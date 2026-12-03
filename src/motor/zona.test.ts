import { describe, expect, it } from "vitest";
import { calcularAlcance } from "./alcance";
import { semiapertura } from "./equipos";
import type { PuntoSensible } from "./lote";
import { Marco } from "./plano";
import type { XY } from "./plano";
import type { ClaseGota, Equipo, Punto } from "./tipos";
import { calcularZona, distanciaALaZona, distanciaASotavento, puntosDentroDelLote } from "./zona";

const MARCO = new Marco(-32.69, -62.1);
const lote = (metros: [number, number][]): Punto[] => metros.map(([x, y]) => MARCO.aGeo({ x, y }));
const punto = (id: number, x: number, y: number): PuntoSensible => ({
  id: String(id),
  tipo: "otro",
  nombre: `P${id}`,
  ...MARCO.aGeo({ x, y }),
});

const RECTANGULO: [number, number][] = [
  [-200, -100],
  [200, -100],
  [200, 100],
  [-200, 100],
];
const EN_L: [number, number][] = [
  [0, 0],
  [400, 0],
  [400, 200],
  [200, 200],
  [200, 400],
  [0, 400],
];
const EN_U: [number, number][] = [
  [0, 0],
  [600, 0],
  [600, 400],
  [400, 400],
  [400, 200],
  [200, 200],
  [200, 400],
  [0, 400],
];

function grilla(minX: number, maxX: number, minY: number, maxY: number, paso: number): PuntoSensible[] {
  const puntos: PuntoSensible[] = [];
  let id = 1;
  for (let x = minX; x <= maxX; x += paso) for (let y = minY; y <= maxY; y += paso) puntos.push(punto(id++, x, y));
  return puntos;
}

const alcanzados = (lote: Punto[], rumbo: number, alcance: number, semi: number, puntos: PuntoSensible[]) =>
  new Set(calcularZona(lote, rumbo, alcance, semi, puntos).alcanzados.map((a) => a.punto.id));

function dentro(p: XY, poligono: XY[]): boolean {
  let adentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i];
    const b = poligono[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) adentro = !adentro;
  }
  return adentro;
}

function seCortan(a: XY, b: XY, c: XY, d: XY): boolean {
  const cruz = (o: XY, p: XY, q: XY) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  return cruz(c, d, a) > 0 !== cruz(c, d, b) > 0 && cruz(a, b, c) > 0 !== cruz(a, b, d) > 0;
}

/**
 * Referencia de fuerza bruta, independiente de la geometría del motor: el punto está alcanzado si
 * el sector invertido que sale de él, aproximado por dentro con rumbos cada 0,1°, toca el lote.
 */
function referencia(p: XY, anillo: XY[], rumbo: number, alcance: number, semi: number): boolean {
  if (dentro(p, anillo)) return true;
  const sector: XY[] = [p];
  const n = Math.max(1, Math.ceil((2 * semi) / 0.1));
  for (let i = 0; i <= n; i++) {
    const g = ((rumbo + 180 - semi + (2 * semi * i) / n) * Math.PI) / 180;
    sector.push({ x: p.x + alcance * Math.sin(g), y: p.y + alcance * Math.cos(g) });
  }
  if (anillo.some((v) => dentro(v, sector))) return true;
  for (let i = 0; i < sector.length; i++) {
    for (let j = 0; j < anillo.length; j++) {
      if (seCortan(sector[i], sector[(i + 1) % sector.length], anillo[j], anillo[(j + 1) % anillo.length])) return true;
    }
  }
  return false;
}

describe("zona edge-v2", () => {
  it.each<[string, [number, number][], number, number, number, number]>([
    ["rectángulo", RECTANGULO, 0, 300, 30, 41.3],
    ["rectángulo", RECTANGULO, 45, 300, 30, 41.3],
    ["rectángulo", RECTANGULO, 3, 120, 15, 17.9],
    ["rectángulo", RECTANGULO, 70, 12, 5, 1.79],
    ["L", EN_L, 90, 300, 30, 41.3],
    ["L", EN_L, 200, 480, 40, 41.3],
    ["L horario", [...EN_L].reverse(), 37, 250, 30, 37.3],
    ["U", EN_U, 0, 300, 30, 41.3],
    ["U", EN_U, 135, 300, 30, 41.3],
    ["U", EN_U, 160, 45, 15, 6.7],
    ["rectángulo con alcance máximo", RECTANGULO, 225, 2000, 40, 97.3],
  ])("%s (caso %#): nunca falta un punto y lo que sobra está pegado al arco",(_, metros, rumbo, alcance, semi, paso) => {
    const puntos = grilla(-alcance - 205.37, 605 + alcance, -alcance - 105.37, 405 + alcance, paso);
    const anillo = metros.map(([x, y]) => ({ x, y }));
    const resultado = alcanzados(lote(metros), rumbo, alcance, semi, puntos);
    for (const p of puntos) {
      const q = MARCO.aPlano(p);
      const v2 = resultado.has(p.id);
      if (referencia(q, anillo, rumbo, alcance - 0.05, semi)) expect(v2, `falta (${q.x}, ${q.y})`).toBe(true);
      else if (v2) expect(referencia(q, anillo, rumbo, alcance + 0.55, semi), `sobra (${q.x}, ${q.y})`).toBe(true);
    }
  });

  it.each([0, 100, 225])("con deriva a %d°, el sentido en que se marcó el lote no cambia lo alcanzado", (rumbo) => {
    for (const metros of [RECTANGULO, EN_L, EN_U]) {
      const puntos = grilla(-900.3, 1500, -900.3, 1500, 61.7);
      const antihorario = alcanzados(lote(metros), rumbo, 400, 30, puntos);
      const horario = alcanzados(lote([...metros].reverse()), rumbo, 400, 30, puntos);
      expect(horario).toEqual(antihorario);
    }
  });

  it("un punto al costado de la esquina a sotavento se alcanza si está dentro del arco", () => {
    const zona = calcularZona(lote(RECTANGULO), 0, 300, 30, [punto(1, 250, 300), punto(2, 450, 150)]);
    expect(zona.alcanzados.map((a) => a.punto.id)).toEqual(["1"]);
    expect(zona.alcanzados[0].distancia).toBeGreaterThan(205);
    expect(zona.alcanzados[0].distancia).toBeLessThan(208);
  });

  it("una entrante a barlovento no se rellena", () => {
    expect(alcanzados(lote(EN_U), 180, 300, 30, [punto(1, 300, 395), punto(2, 300, 210)])).toEqual(new Set(["2"]));
  });

  it("un lote que se cruza a sí mismo barre todos sus bordes", () => {
    const mono = lote([
      [0, 0],
      [100, 100],
      [0, 100],
      [100, 0],
    ]);
    const resultado = alcanzados(mono, 90, 300, 30, [punto(1, 150, 50), punto(2, -50, 50)]);
    expect(resultado.has("1")).toBe(true);
    expect(resultado.has("2")).toBe(false);
  });

  it("más viento nunca saca un punto alcanzado", () => {
    const puntos = grilla(-260.3, 260, -160.3, 260, 7.9);
    let anterior: Set<string> | null = null;
    for (const viento of [3, 4.99, 5, 7, 9.99, 10, 15, 30]) {
      const alcance = calcularAlcance("autopropulsado", "extra-gruesa", 0.5, viento, 22, 60).metros;
      const actual = alcanzados(lote(RECTANGULO), 0, alcance, semiapertura("autopropulsado", "extra-gruesa"), puntos);
      if (anterior) for (const id of anterior) expect(actual.has(id)).toBe(true);
      anterior = actual;
    }
  });

  it("los puntos dentro del lote o sobre su borde se alcanzan a 0 m, sin importar el viento", () => {
    const puntos = [punto(1, 0, 0), punto(2, 200, 50), punto(3, 0, 150)];
    expect(puntosDentroDelLote(lote(RECTANGULO), puntos).map((a) => [a.punto.id, a.distancia])).toEqual([
      ["1", 0],
      ["2", 0],
    ]);
    const zona = calcularZona(lote(RECTANGULO), 180, 30, 15, puntos);
    expect(zona.alcanzados.filter((a) => a.distancia === 0).map((a) => a.punto.id)).toEqual(["1", "2"]);
  });

  it("sin lote no hay zona", () => {
    expect(calcularZona([], 0, 300, 30, [punto(1, 0, 0)])).toEqual({ piezas: [], alcanzados: [] });
  });
});

describe("semiapertura", () => {
  it.each<[Equipo, ClaseGota, number]>([
    ["autopropulsado", "media", 15],
    ["autopropulsado", "fina", 20],
    ["autopropulsado", "gruesa", 10],
    ["autopropulsado", "muy-gruesa", 7.5],
    ["autopropulsado", "extra-gruesa", 5],
    ["dron", "fina", 40],
    ["avion", "fina", 30],
    ["mochila", "gruesa", 12],
  ])("%s con gota %s se abre %d° a cada lado", (equipo, gota, esperada) => {
    expect(semiapertura(equipo, gota)).toBe(esperada);
  });
});

describe("distancia a sotavento", () => {
  it("se mide desde el borde del lote, y a barlovento no hay", () => {
    const rect = lote(RECTANGULO);
    expect(distanciaASotavento(rect, MARCO.aGeo({ x: 0, y: 250 }), 0)).toBeCloseTo(150, 1);
    expect(distanciaASotavento(rect, MARCO.aGeo({ x: 0, y: -250 }), 0)).toBeNull();
    expect(distanciaASotavento(rect, MARCO.aGeo({ x: 0, y: 0 }), 0)).toBe(0);
  });
});

describe("distancia a la zona", () => {
  it("mide hasta la zona en abanico, no restando el alcance a la distancia al lote", () => {
    const rect = lote(RECTANGULO);
    const zona = calcularZona(rect, 0, 100, 15, []);
    // A 78 m del lote, menos que los 100 de alcance, pero al costado: el abanico de 15° no llega.
    const alCostado = MARCO.aGeo({ x: 260, y: 150 });
    expect(calcularZona(rect, 0, 100, 15, [punto(1, 260, 150)]).alcanzados).toEqual([]);
    const distancia = distanciaALaZona(rect, zona.piezas, alCostado)!;
    expect(distancia).toBeGreaterThan(20);
    expect(distancia).toBeLessThan(60);
    expect(distanciaALaZona(rect, zona.piezas, MARCO.aGeo({ x: 0, y: 150 }))).toBe(0);
    expect(distanciaALaZona(rect, [], alCostado)).toBeNull();
  });
});
