import type { Pronostico } from "@/datos/pronostico";
import type { PuntoSensible, TipoPunto } from "@/motor/lote";
import type { Configuracion, Equipo, Punto } from "@/motor/tipos";

/*
 * Lo que marca el aplicador queda guardado en el teléfono, para no cargarlo cada vez.
 * Todo lo que se lee se valida: un dato viejo o roto se descarta en lugar de romper la app.
 */

export const CLAVES = {
  lote: "derivapp-lote-v1",
  puntos: "derivapp-puntos-v1",
  configuracion: "derivapp-configuracion-v1",
  pronostico: "derivapp-pronostico-v1",
} as const;

/** El último pronóstico que se pudo traer: sirve de respaldo cuando no hay señal. */
export interface PronosticoGuardado extends Pronostico {
  /** A qué lugar corresponde. */
  clave: string;
}

export function leer<T>(clave: string, esValido: (dato: unknown) => dato is T, porDefecto: T): T {
  try {
    const dato: unknown = JSON.parse(localStorage.getItem(clave) ?? "null");
    return esValido(dato) ? dato : porDefecto;
  } catch {
    return porDefecto;
  }
}

export function guardar(clave: string, dato: unknown): void {
  try {
    localStorage.setItem(clave, JSON.stringify(dato));
  } catch {
    // Sin lugar o en modo privado: la app sigue andando, solo que sin recordar.
  }
}

const esObjeto = (dato: unknown): dato is Record<string, unknown> => typeof dato === "object" && dato !== null;
const esNumero = (dato: unknown): dato is number => typeof dato === "number" && Number.isFinite(dato);
const esPunto = (dato: unknown): dato is Punto => esObjeto(dato) && esNumero(dato.lat) && esNumero(dato.lon);

const TIPOS: TipoPunto[] = ["escuela", "casas", "agua", "otro"];
const EQUIPOS: Equipo[] = ["autopropulsado", "dron", "avion"];

export function esLote(dato: unknown): dato is Punto[] {
  return Array.isArray(dato) && dato.every(esPunto);
}

export function esListaDePuntos(dato: unknown): dato is PuntoSensible[] {
  return (
    Array.isArray(dato) &&
    dato.every(
      (p) =>
        esPunto(p) &&
        esObjeto(p) &&
        typeof p.id === "string" &&
        typeof p.nombre === "string" &&
        TIPOS.includes(p.tipo as TipoPunto),
    )
  );
}

export function esPronosticoGuardado(dato: unknown): dato is PronosticoGuardado {
  return (
    esObjeto(dato) &&
    typeof dato.clave === "string" &&
    typeof dato.traido === "string" &&
    esNumero(dato.desfaseSegundos) &&
    Array.isArray(dato.horas) &&
    dato.horas.every(
      (h) =>
        esObjeto(h) &&
        typeof h.hora === "string" &&
        esNumero(h.viento) &&
        esNumero(h.direccion) &&
        esNumero(h.rafagas) &&
        esNumero(h.temperatura) &&
        esNumero(h.humedad) &&
        (h.temperatura80 === null || esNumero(h.temperatura80)) &&
        esNumero(h.lluvia) &&
        typeof h.esDeDia === "boolean",
    )
  );
}

export function esConfiguracion(dato: unknown): dato is Configuracion {
  return (
    esObjeto(dato) &&
    EQUIPOS.includes(dato.equipo as Equipo) &&
    esNumero(dato.altura) &&
    dato.altura > 0 &&
    esNumero(dato.dvm) &&
    dato.dvm > 0
  );
}
