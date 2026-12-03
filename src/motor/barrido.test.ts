import { describe, expect, it } from "vitest";
import { EXCESO_MAXIMO_ARCO_METROS, desplazamientosDelSector, piezas } from "./barrido";
import type { XY } from "./plano";

function dentro(p: XY, poligono: XY[]): boolean {
  let adentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i];
    const b = poligono[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) adentro = !adentro;
  }
  return adentro;
}

function distanciaAlBorde(p: XY, anillo: XY[]): number {
  let minimo = Infinity;
  for (let i = 0; i < anillo.length; i++) {
    const a = anillo[i];
    const b = anillo[(i + 1) % anillo.length];
    const bx = b.x - a.x;
    const by = b.y - a.y;
    const l2 = bx * bx + by * by;
    const t = l2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * bx + (p.y - a.y) * by) / l2));
    minimo = Math.min(minimo, Math.hypot(p.x - a.x - t * bx, p.y - a.y - t * by));
  }
  return minimo;
}

const contiene = (z: XY[], p: XY) => dentro(p, z) || distanciaAlBorde(p, z) < 1e-6;

describe("sector del barrido", () => {
  it.each([
    [20, 5],
    [20, 40],
    [485, 30],
    [2000, 40],
    [2000, 90],
    [137.3, 12],
  ])("con alcance %d y semiapertura %d el arco queda por fuera, con exceso acotado", (alcance, semiapertura) => {
    const rumbo = 73;
    const sector = [{ x: 0, y: 0 }, ...desplazamientosDelSector(rumbo, alcance, semiapertura)];
    for (let i = 0; i <= 2000; i++) {
      const g = ((rumbo - semiapertura + (2 * semiapertura * i) / 2000) * Math.PI) / 180;
      const enElArco = { x: alcance * Math.sin(g), y: alcance * Math.cos(g) };
      const alBorde = distanciaAlBorde(enElArco, sector);
      expect(dentro(enElArco, sector) || alBorde < 1e-6).toBe(true);
      expect(alBorde).toBeLessThanOrEqual(EXCESO_MAXIMO_ARCO_METROS + 1e-9);
    }
  });

  it.each([
    [20, 5],
    [50.87, 40],
    [50.89, 40],
    [485, 30],
    [2000, 40],
  ])("con alcance %d y semiapertura %d los vértices del arco están entre el alcance y el exceso máximo", (alcance, semiapertura) => {
    for (const o of desplazamientosDelSector(10, alcance, semiapertura)) {
      const radio = Math.hypot(o.x, o.y);
      expect(radio).toBeGreaterThanOrEqual(alcance - 1e-9);
      expect(radio).toBeLessThanOrEqual(alcance + EXCESO_MAXIMO_ARCO_METROS + 1e-9);
    }
  });

  it("los sectores de alcances crecientes quedan uno dentro del otro", () => {
    const sector = (alcance: number) => [{ x: 0, y: 0 }, ...desplazamientosDelSector(0, alcance, 40)];
    for (let alcance = 20; alcance < 2000; alcance *= 1.013) {
      const grande = sector(alcance * 1.013);
      for (const v of sector(alcance).slice(1)) expect(contiene(grande, v)).toBe(true);
    }
  });

  it.each([-1, 90.5, Number.NaN])("rechaza la semiapertura %d", (semiapertura) => {
    expect(() => desplazamientosDelSector(0, 100, semiapertura)).toThrow(RangeError);
  });

  it.each([0, -5, Number.POSITIVE_INFINITY])("rechaza el alcance %d", (alcance) => {
    expect(() => desplazamientosDelSector(0, alcance, 20)).toThrow(RangeError);
  });
});

describe("piezas del barrido", () => {
  it("hay una pieza convexa por cada borde que mira a sotavento, y contiene su borde", () => {
    const lote = [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 200 },
      { x: 200, y: 200 },
      { x: 200, y: 400 },
      { x: 0, y: 400 },
    ];
    const resultado = piezas(lote, 30, 300, 25);

    const rad = (g: number) => (g * Math.PI) / 180;
    const participantes = lote
      .map((a, i) => ({ a, b: lote[(i + 1) % lote.length] }))
      .filter(({ a, b }) => {
        const nx = b.y - a.y;
        const ny = -(b.x - a.x);
        return (nx * Math.sin(rad(30)) + ny * Math.cos(rad(30))) / Math.hypot(nx, ny) > -Math.sin(rad(25));
      });
    expect(resultado).toHaveLength(participantes.length);
    participantes.forEach(({ a, b }, i) => {
      expect(contiene(resultado[i], a)).toBe(true);
      expect(contiene(resultado[i], b)).toBe(true);
      expect(contiene(resultado[i], { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })).toBe(true);
    });
    for (const pieza of resultado) {
      for (let i = 0; i < pieza.length; i++) {
        const a = pieza[i];
        const b = pieza[(i + 1) % pieza.length];
        const c = pieza[(i + 2) % pieza.length];
        expect((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)).toBeGreaterThan(0);
      }
    }
  });

  it.each([100, 101])("un lote que se cruza a sí mismo barre todos sus bordes (último x = %d)", (xUltimo) => {
    const mono = [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
      { x: xUltimo, y: 0 },
    ];
    const resultado = piezas(mono, 90, 50, 20);
    expect(resultado).toHaveLength(4);
    expect(resultado.some((z) => dentro({ x: 130, y: 95 }, z))).toBe(true);
    expect(resultado.some((z) => dentro({ x: -30, y: 50 }, z))).toBe(false);
  });
});
