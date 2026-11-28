import type { Punto } from "./tipos";

const METROS_POR_GRADO = 111_320;
const aRadianes = (grados: number) => (grados * Math.PI) / 180;

/** Corre un punto tantos metros en un rumbo, medido en grados desde el norte y en sentido horario. */
export function desplazar(punto: Punto, metros: number, rumbo: number): Punto {
  const r = aRadianes(rumbo);
  return {
    lat: punto.lat + (metros * Math.cos(r)) / METROS_POR_GRADO,
    lon: punto.lon + (metros * Math.sin(r)) / (METROS_POR_GRADO * Math.cos(aRadianes(punto.lat))),
  };
}

/** Distancia en metros entre dos puntos cercanos. */
export function distancia(a: Punto, b: Punto): number {
  const norte = (b.lat - a.lat) * METROS_POR_GRADO;
  const este = (b.lon - a.lon) * METROS_POR_GRADO * Math.cos(aRadianes((a.lat + b.lat) / 2));
  return Math.hypot(norte, este);
}

/** El centro de un lote, como promedio de sus vértices. Alcanza para pedir el pronóstico. */
export function centroDeLote(lote: Punto[]): Punto {
  const suma = lote.reduce((s, p) => ({ lat: s.lat + p.lat, lon: s.lon + p.lon }), { lat: 0, lon: 0 });
  return { lat: suma.lat / lote.length, lon: suma.lon / lote.length };
}

/** Envolvente convexa, en sentido antihorario y sin repetir el primer punto. */
export function envolventeConvexa(puntos: Punto[]): Punto[] {
  const p = [...puntos].sort((a, b) => a.lon - b.lon || a.lat - b.lat);
  if (p.length < 3) return p;

  const giro = (o: Punto, a: Punto, b: Punto) =>
    (a.lon - o.lon) * (b.lat - o.lat) - (a.lat - o.lat) * (b.lon - o.lon);

  const mitad = (orden: Punto[]) => {
    const cadena: Punto[] = [];
    for (const q of orden) {
      while (cadena.length >= 2 && giro(cadena[cadena.length - 2], cadena[cadena.length - 1], q) <= 0) {
        cadena.pop();
      }
      cadena.push(q);
    }
    cadena.pop();
    return cadena;
  };

  return [...mitad(p), ...mitad([...p].reverse())];
}

/**
 * Zona de deriva: la envolvente del lote y de sus copias corridas `alcance` metros
 * en tres rumbos, el eje y el eje más y menos la apertura. Incluye al lote.
 */
export function zonaDeDeriva(lote: Punto[], alcance: number, rumbo: number, apertura: number): Punto[] {
  if (lote.length < 3 || !(alcance > 0)) return [];
  const rumbos = [rumbo - apertura, rumbo, rumbo + apertura];
  const corridos = rumbos.flatMap((r) => lote.map((vertice) => desplazar(vertice, alcance, r)));
  return envolventeConvexa([...lote, ...corridos]);
}

export function puntoEnPoligono(punto: Punto, poligono: Punto[]): boolean {
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i];
    const b = poligono[j];
    const cruza =
      a.lat > punto.lat !== b.lat > punto.lat &&
      punto.lon < ((b.lon - a.lon) * (punto.lat - a.lat)) / (b.lat - a.lat) + a.lon;
    if (cruza) dentro = !dentro;
  }
  return dentro;
}
