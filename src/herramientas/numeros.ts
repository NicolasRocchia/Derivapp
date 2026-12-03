import type { UnidadDeDosis } from "./caldo";

export const ESPACIO = " ";

// Fuera de este rango no hay dato de campo razonable, y acotarlo evita desbordes y divisiones por cero.
export const MAXIMO = 1_000_000;
export const MINIMO_POSITIVO = 0.0001;

const SEPARADORES = /[.,]/;
const esDigito = (c: string) => c >= "0" && c <= "9";

function estaAgrupado(digitos: string, separador: string): boolean {
  const grupos = digitos.split(separador);
  return grupos[0].length >= 1 && grupos[0].length <= 3 && grupos.slice(1).every((g) => g.length === 3);
}

function normalizar(texto: string): string | null {
  const limpio = texto.trim();
  if (limpio === "" || [...limpio].some((c) => !esDigito(c) && c !== "." && c !== ",")) return null;

  const ultimo = Math.max(limpio.lastIndexOf("."), limpio.lastIndexOf(","));
  if (ultimo < 0) return limpio;

  const separador = limpio[ultimo];
  const otro = separador === "." ? "," : ".";
  const entero = limpio.slice(0, ultimo);

  if (entero.includes(separador)) {
    if (limpio.includes(otro) || !estaAgrupado(limpio, separador)) return null;
    return limpio.split(separador).join("");
  }

  if (entero.includes(otro) && !estaAgrupado(entero, otro)) return null;
  return `${entero.split(otro).join("")}.${limpio.slice(ultimo + 1)}`;
}

export function leerNumero(texto: string | null | undefined): number | null {
  if (texto == null) return null;
  const normalizado = normalizar(texto);
  if (normalizado === null || !/\d/.test(normalizado)) return null;
  const valor = Number(normalizado);
  if (!Number.isFinite(valor) || valor > MAXIMO || (valor > 0 && valor < MINIMO_POSITIVO)) return null;
  return valor;
}

// "1.500" se lee como 1,5, pero quien lo escribe puede querer decir mil quinientos.
export function esAmbiguo(texto: string | null | undefined): boolean {
  if (texto == null) return false;
  const limpio = texto.trim();
  const primero = limpio.search(SEPARADORES);
  if (primero < 0 || primero !== Math.max(limpio.lastIndexOf("."), limpio.lastIndexOf(","))) return false;
  const entero = limpio.slice(0, primero);
  const fraccion = limpio.slice(primero + 1);
  return (
    entero.length >= 1 &&
    entero.length <= 3 &&
    fraccion.length === 3 &&
    [...entero].every(esDigito) &&
    [...fraccion].every(esDigito) &&
    [...entero].some((c) => c !== "0")
  );
}

export function lecturaAmbigua(texto: string): string | null {
  const valor = leerNumero(texto);
  if (valor === null || !esAmbiguo(texto)) return null;
  const digitos = texto.replace(/\D/g, "").replace(/^0+/, "");
  return `Se toma como ${simple(valor, 3)}. Para ${digitos}, escribilo sin punto ni coma.`;
}

// El redondeo previo a 12 cifras borra el ruido de la coma flotante: 37,4999999 se escribe 37,5.
export function simple(valor: number, decimales = 2): string {
  const limpio = Number(valor.toPrecision(12));
  const factor = 10 ** decimales;
  const redondeado = (Math.sign(limpio) * Math.round(Math.abs(limpio) * factor)) / factor;
  return (redondeado === 0 ? 0 : redondeado).toLocaleString("es-AR", { maximumFractionDigits: decimales });
}

export function conUnidad(valor: number, unidad: string, decimales = 2): string {
  return `${simple(valor, decimales)}${ESPACIO}${unidad}`;
}

export function plata(valor: number): string {
  const limpio = Number(valor.toPrecision(12));
  const texto = limpio.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `USD${ESPACIO}${texto === "-0,00" ? "0,00" : texto}`;
}

const DE_VOLUMEN: UnidadDeDosis[] = ["L/ha", "cc/ha", "cc/100 L"];

// Siempre en la unidad en que se mide: una cantidad chica de kg o L pasa a g o cc,
// y una cantidad positiva nunca se muestra como cero.
export function cantidad(monto: number, unidad: UnidadDeDosis): string {
  const esVolumen = DE_VOLUMEN.includes(unidad);
  const chica = unidad === "L/ha" || unidad === "kg/ha" ? monto * 1000 : monto;
  const unidadChica = esVolumen ? "cc" : "g";

  if (chica >= 1000) {
    const grande = chica / 1000;
    return conUnidad(grande, esVolumen ? "L" : "kg", grande < 10 ? 3 : grande < 100 ? 2 : 1);
  }

  if (chica > 0 && chica < 0.005) return `menos de 0,01${ESPACIO}${unidadChica}`;
  return conUnidad(chica, unidadChica, chica >= 100 ? 0 : chica >= 10 ? 1 : 2);
}
