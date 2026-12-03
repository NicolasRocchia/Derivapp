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

/** Superficie del lote en metros cuadrados. Da cero si las esquinas están en línea o repetidas. */
export function areaDeLote(lote: Punto[]): number {
  if (lote.length < 3) return 0;
  const origen = lote[0];
  const metrosPorGradoDeLon = METROS_POR_GRADO * Math.cos(aRadianes(origen.lat));
  let doble = 0;
  for (let i = 0; i < lote.length; i++) {
    const a = lote[i];
    const b = lote[(i + 1) % lote.length];
    const ax = (a.lon - origen.lon) * metrosPorGradoDeLon;
    const ay = (a.lat - origen.lat) * METROS_POR_GRADO;
    const bx = (b.lon - origen.lon) * metrosPorGradoDeLon;
    const by = (b.lat - origen.lat) * METROS_POR_GRADO;
    doble += ax * by - bx * ay;
  }
  return Math.abs(doble) / 2;
}
