import type { Punto } from "./tipos";

/*
 * Geometría plana del motor de AgroConnect (DriftPlanarGeometry). Coordenadas en metros de un
 * mismo marco: x al este, y al norte. Los anillos van abiertos y en cualquier sentido de giro.
 */

export interface XY {
  x: number;
  y: number;
}

export const METROS_POR_GRADO_LAT = 111_320;
const TOLERANCIA_METROS = 1e-6;

export class Marco {
  readonly metrosPorGradoLon: number;

  constructor(
    readonly latitud: number,
    readonly longitud: number,
  ) {
    this.metrosPorGradoLon = METROS_POR_GRADO_LAT * Math.cos((latitud * Math.PI) / 180);
  }

  static centradoEn(vertices: Punto[]): Marco {
    const lat = vertices.reduce((s, v) => s + v.lat, 0) / vertices.length;
    const lon = vertices.reduce((s, v) => s + v.lon, 0) / vertices.length;
    return new Marco(lat, lon);
  }

  aPlano(p: Punto): XY {
    return { x: (p.lon - this.longitud) * this.metrosPorGradoLon, y: (p.lat - this.latitud) * METROS_POR_GRADO_LAT };
  }

  aGeo(p: XY): Punto {
    return { lat: this.latitud + p.y / METROS_POR_GRADO_LAT, lon: this.longitud + p.x / this.metrosPorGradoLon };
  }
}

export function distanciaASegmento(p: XY, a: XY, b: XY): number {
  const bx = b.x - a.x;
  const by = b.y - a.y;
  const largo2 = bx * bx + by * by;
  const t = largo2 === 0 ? 0 : Math.min(Math.max(((p.x - a.x) * bx + (p.y - a.y) * by) / largo2, 0), 1);
  return Math.hypot(p.x - (a.x + t * bx), p.y - (a.y + t * by));
}

export function distanciaAlBorde(p: XY, anillo: XY[]): number {
  let minimo = Number.MAX_VALUE;
  for (let i = 0; i < anillo.length; i++) {
    minimo = Math.min(minimo, distanciaASegmento(p, anillo[i], anillo[(i + 1) % anillo.length]));
  }
  return minimo;
}

function rayo(anillo: XY[], p: XY): boolean {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const a = anillo[i];
    const b = anillo[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

export function contieneOToca(anillo: XY[], p: XY): boolean {
  return anillo.length >= 3 && (distanciaAlBorde(p, anillo) <= TOLERANCIA_METROS || rayo(anillo, p));
}

/** Cero si el punto está dentro del anillo o sobre su borde. */
export function distanciaAlAnillo(p: XY, anillo: XY[]): number {
  return contieneOToca(anillo, p) ? 0 : distanciaAlBorde(p, anillo);
}

export function areaConSigno(anillo: XY[]): number {
  if (anillo.length === 0) return 0;
  const o = anillo[0];
  let doble = 0;
  for (let i = 0; i < anillo.length; i++) {
    const p = anillo[i];
    const q = anillo[(i + 1) % anillo.length];
    doble += (p.x - o.x) * (q.y - o.y) - (q.x - o.x) * (p.y - o.y);
  }
  return doble / 2;
}

const cruz = (a: XY, b: XY, c: XY) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

function seCruzanPropiamente(p1: XY, p2: XY, q1: XY, q2: XY): boolean {
  if (
    distanciaASegmento(q1, p1, p2) <= TOLERANCIA_METROS ||
    distanciaASegmento(q2, p1, p2) <= TOLERANCIA_METROS ||
    distanciaASegmento(p1, q1, q2) <= TOLERANCIA_METROS ||
    distanciaASegmento(p2, q1, q2) <= TOLERANCIA_METROS
  ) {
    return false;
  }
  return (
    Math.sign(cruz(p1, p2, q1)) * Math.sign(cruz(p1, p2, q2)) < 0 &&
    Math.sign(cruz(q1, q2, p1)) * Math.sign(cruz(q1, q2, p2)) < 0
  );
}

export function segmentosSeTocan(p1: XY, p2: XY, q1: XY, q2: XY): boolean {
  if (seCruzanPropiamente(p1, p2, q1, q2)) return true;
  return (
    distanciaASegmento(q1, p1, p2) <= TOLERANCIA_METROS ||
    distanciaASegmento(q2, p1, p2) <= TOLERANCIA_METROS ||
    distanciaASegmento(p1, q1, q2) <= TOLERANCIA_METROS ||
    distanciaASegmento(p2, q1, q2) <= TOLERANCIA_METROS
  );
}

function cajasSeTocan(a: XY, b: XY, c: XY, d: XY): boolean {
  return (
    Math.max(a.x, b.x) + TOLERANCIA_METROS >= Math.min(c.x, d.x) &&
    Math.max(c.x, d.x) + TOLERANCIA_METROS >= Math.min(a.x, b.x) &&
    Math.max(a.y, b.y) + TOLERANCIA_METROS >= Math.min(c.y, d.y) &&
    Math.max(c.y, d.y) + TOLERANCIA_METROS >= Math.min(a.y, b.y)
  );
}

/** Sin lados que se crucen ni se toquen fuera de sus esquinas, sin esquinas repetidas y con área. */
export function esAnilloSimple(anillo: XY[]): boolean {
  const n = anillo.length;
  if (n < 3 || Math.abs(areaConSigno(anillo)) < 0.01) return false;

  for (let i = 0; i < n; i++) {
    const a = anillo[i];
    const b = anillo[(i + 1) % n];
    if (distanciaASegmento(a, b, b) <= TOLERANCIA_METROS) return false;
    for (let j = i + 1; j < n; j++) {
      const adyacentes = j === i + 1 || (i === 0 && j === n - 1);
      const c = anillo[j];
      const d = anillo[(j + 1) % n];
      if (adyacentes) {
        const comun = j === i + 1 ? b : a;
        const otroDeAB = j === i + 1 ? a : b;
        const otroDeCD = j === i + 1 ? d : c;
        if (
          distanciaASegmento(otroDeCD, comun, otroDeAB) <= TOLERANCIA_METROS ||
          distanciaASegmento(otroDeAB, comun, otroDeCD) <= TOLERANCIA_METROS
        ) {
          return false;
        }
      } else if (cajasSeTocan(a, b, c, d) && segmentosSeTocan(a, b, c, d)) {
        return false;
      }
    }
  }
  return true;
}
