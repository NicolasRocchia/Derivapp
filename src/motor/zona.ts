import { piezas as piezasDelBarrido } from "./barrido";
import { Marco, contieneOToca, distanciaAlAnillo, distanciaAlBorde } from "./plano";
import type { PuntoSensible } from "./lote";
import type { Punto } from "./tipos";

export interface Alcanzado {
  punto: PuntoSensible;
  /** Metros desde el borde del lote, sin redondear. Cero si está dentro del lote. */
  distancia: number;
}

export interface Zona {
  /** Las piezas del barrido, en coordenadas geográficas. Unidas con el lote forman la zona. */
  piezas: Punto[][];
  alcanzados: Alcanzado[];
}

/** Los puntos dentro del lote o sobre su borde: los alcanza la aplicación con cualquier viento. */
export function puntosDentroDelLote(lote: Punto[], puntos: PuntoSensible[]): Alcanzado[] {
  if (lote.length < 3) return [];
  const marco = Marco.centradoEn(lote);
  const anillo = lote.map((v) => marco.aPlano(v));
  return puntos.filter((p) => contieneOToca(anillo, marco.aPlano(p))).map((punto) => ({ punto, distancia: 0 }));
}

/**
 * La zona edge-v2 de AgroConnect y lo que alcanza. Quién queda alcanzado se decide contra las
 * piezas, nunca contra el dibujo: el dibujo resta el lote y perdería los puntos de adentro.
 */
export function calcularZona(
  lote: Punto[],
  rumboDeriva: number,
  alcance: number,
  semiapertura: number,
  puntos: PuntoSensible[],
): Zona {
  if (lote.length < 3) return { piezas: [], alcanzados: [] };
  const marco = Marco.centradoEn(lote);
  const anillo = lote.map((v) => marco.aPlano(v));
  const piezas = piezasDelBarrido(anillo, rumboDeriva, alcance, semiapertura);

  const alcanzados: Alcanzado[] = [];
  for (const punto of puntos) {
    const p = marco.aPlano(punto);
    if (contieneOToca(anillo, p)) {
      alcanzados.push({ punto, distancia: 0 });
    } else if (piezas.some((pieza) => contieneOToca(pieza, p))) {
      alcanzados.push({ punto, distancia: distanciaAlAnillo(p, anillo) });
    }
  }

  return { piezas: piezas.map((pieza) => pieza.map((v) => marco.aGeo(v))), alcanzados };
}

/** A cuántos metros de la zona queda un punto que no alcanza. Cero si la toca. Null sin piezas. */
export function distanciaALaZona(lote: Punto[], piezas: Punto[][], punto: Punto): number | null {
  if (lote.length < 3 || piezas.length === 0) return null;
  const marco = Marco.centradoEn(lote);
  const p = marco.aPlano(punto);
  const anillos = [lote, ...piezas].map((anillo) => anillo.map((v) => marco.aPlano(v)));
  if (anillos.some((anillo) => contieneOToca(anillo, p))) return 0;
  return Math.min(...anillos.map((anillo) => distanciaAlBorde(p, anillo)));
}

/**
 * A cuántos metros del borde del lote queda un punto que está a sotavento, para ubicarlo en el
 * dibujo de costado. Null si queda a barlovento. No dice si la deriva lo alcanza.
 */
export function distanciaASotavento(lote: Punto[], punto: Punto, rumboDeriva: number): number | null {
  if (lote.length < 3) return null;
  const marco = Marco.centradoEn(lote);
  const anillo = lote.map((v) => marco.aPlano(v));
  const p = marco.aPlano(punto);
  if (contieneOToca(anillo, p)) return 0;

  const r = (rumboDeriva * Math.PI) / 180;
  const cx = anillo.reduce((s, v) => s + v.x, 0) / anillo.length;
  const cy = anillo.reduce((s, v) => s + v.y, 0) / anillo.length;
  const aLoLargo = (p.x - cx) * Math.sin(r) + (p.y - cy) * Math.cos(r);
  return aLoLargo > 0 ? distanciaAlBorde(p, anillo) : null;
}
