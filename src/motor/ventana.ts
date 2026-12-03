import type { Nivel } from "./tipos";

/** Un bloque de horas seguidas. `hasta` no se incluye. */
export interface Ventana {
  desde: number;
  hasta: number;
  /** "ok" si todo el bloque es verde. "precaucion" si es el mejor bloque sin horas rojas. */
  nivel: "ok" | "precaucion";
}

const HORAS_MINIMAS = 2;

/** El bloque más largo de horas que sirven. A igual largo gana el primero, que es el más cercano. */
function bloqueMasLargo(sirve: boolean[]): { desde: number; hasta: number } | null {
  let mejor: { desde: number; hasta: number } | null = null;
  let inicio = -1;
  for (let i = 0; i <= sirve.length; i++) {
    if (i < sirve.length && sirve[i]) {
      if (inicio < 0) inicio = i;
      continue;
    }
    if (inicio >= 0) {
      const largo = i - inicio;
      if (largo >= HORAS_MINIMAS && (mejor === null || largo > mejor.hasta - mejor.desde)) {
        mejor = { desde: inicio, hasta: i };
      }
      inicio = -1;
    }
  }
  return mejor;
}

/**
 * La mejor ventana de aplicación: el bloque más largo de horas verdes seguidas.
 * Si no hay ninguno de dos horas o más, el mejor bloque de horas verdes y amarillas: una hora
 * sin datos corta la ventana igual que una roja.
 * Null si tampoco hay.
 */
export function mejorVentana(colores: Nivel[]): Ventana | null {
  const verde = bloqueMasLargo(colores.map((c) => c === "ok"));
  if (verde) return { ...verde, nivel: "ok" };
  const sinRojo = bloqueMasLargo(colores.map((c) => c === "ok" || c === "precaucion"));
  return sinRojo ? { ...sinRojo, nivel: "precaucion" } : null;
}
