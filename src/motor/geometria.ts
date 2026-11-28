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

/** Cada cuántos grados se corre una copia del lote para armar el arco de la zona. */
const PASO_DEL_ARCO = 5;

/**
 * Zona de deriva: la envolvente del lote y de sus copias corridas `alcance` metros
 * en todos los rumbos de la apertura, de a 5 grados. Incluye al lote.
 *
 * Con solo tres rumbos, la envolvente unía los extremos con una cuerda y dejaba afuera
 * la panza del arco: con 25 grados de apertura quedaba un 2 % corta en el medio.
 */
export function zonaDeDeriva(lote: Punto[], alcance: number, rumbo: number, apertura: number): Punto[] {
  if (lote.length < 3 || !(alcance > 0)) return [];
  const pasos = Math.max(1, Math.ceil((2 * apertura) / PASO_DEL_ARCO));
  const rumbos =
    apertura > 0
      ? Array.from({ length: pasos + 1 }, (_, i) => rumbo - apertura + (2 * apertura * i) / pasos)
      : [rumbo];
  const corridos = rumbos.flatMap((r) => lote.map((vertice) => desplazar(vertice, alcance, r)));
  return envolventeConvexa([...lote, ...corridos]);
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

/**
 * A cuántos metros del lote queda un punto en la dirección de la deriva: el menor
 * alcance con el que la zona lo toca. Cero si está dentro del lote, y null si la zona
 * no lo toca ni con el tope, porque queda a un costado o a barlovento.
 */
export function distanciaASotavento(
  punto: Punto,
  lote: Punto[],
  rumbo: number,
  apertura: number,
  tope = 2000,
): number | null {
  if (lote.length < 3) return null;
  if (puntoEnPoligono(punto, envolventeConvexa(lote))) return 0;
  if (!puntoEnPoligono(punto, zonaDeDeriva(lote, tope, rumbo, apertura))) return null;

  let cerca = 0;
  let lejos = tope;
  for (let i = 0; i < 18; i++) {
    const medio = (cerca + lejos) / 2;
    if (puntoEnPoligono(punto, zonaDeDeriva(lote, medio, rumbo, apertura))) lejos = medio;
    else cerca = medio;
  }
  return lejos;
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
