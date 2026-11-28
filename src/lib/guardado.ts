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
const entre = (dato: unknown, minimo: number, maximo: number): dato is number =>
  esNumero(dato) && dato >= minimo && dato <= maximo;
const esPunto = (dato: unknown): dato is Punto =>
  esObjeto(dato) && entre(dato.lat, -90, 90) && entre(dato.lon, -180, 180);
const esNumeroONull = (dato: unknown): dato is number | null => dato === null || esNumero(dato);

// Límites amplios de lo que tiene sentido físico. Un valor absurdo guardado, como un
// DVM gigante, daría un alcance casi nulo y una hora verde que no corresponde.
const ALTURA = { minima: 0.1, maxima: 20 };
const DVM = { minimo: 20, maximo: 2000 };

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
        (h.sinDatos === undefined || typeof h.sinDatos === "boolean") &&
        esNumero(h.viento) &&
        esNumero(h.direccion) &&
        esNumeroONull(h.rafagas) &&
        esNumero(h.temperatura) &&
        esNumero(h.humedad) &&
        esNumeroONull(h.temperatura80) &&
        esNumeroONull(h.lluvia) &&
        typeof h.esDeDia === "boolean",
    )
  );
}

export function esConfiguracion(dato: unknown): dato is Configuracion {
  return (
    esObjeto(dato) &&
    EQUIPOS.includes(dato.equipo as Equipo) &&
    entre(dato.altura, ALTURA.minima, ALTURA.maxima) &&
    entre(dato.dvm, DVM.minimo, DVM.maximo)
  );
}
