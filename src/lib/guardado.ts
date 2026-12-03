import type { Pronostico } from "@/datos/pronostico";
import { CLASES_GOTA, EQUIPOS } from "@/motor/equipos";
import type { PuntoSensible, TipoPunto } from "@/motor/lote";
import type { ClaseGota, Configuracion, Equipo, Punto } from "@/motor/tipos";

/*
 * Lo que marca el aplicador queda guardado en el teléfono, para no cargarlo cada vez.
 * Todo lo que se lee se valida: un dato viejo o roto se descarta en lugar de romper la app.
 */

export const CLAVES = {
  lote: "derivapp-lote-v1",
  puntos: "derivapp-puntos-v1",
  configuracion: "derivapp-configuracion-v2",
  pronostico: "derivapp-pronostico-v2",
} as const;

/**
 * Formatos anteriores. La configuración v1 se convierte; el pronóstico v1 se descarta, porque
 * no guardaba qué dato faltaba. Ninguno se borra: una versión vieja abierta en otra pestaña los sigue leyendo.
 */
export const CLAVES_ANTERIORES = {
  configuracion: "derivapp-configuracion-v1",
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

const TIPOS: TipoPunto[] = ["escuela", "casas", "agua", "otro"];
const EQUIPOS_VALIDOS = Object.keys(EQUIPOS) as Equipo[];
const GOTAS_VALIDAS = CLASES_GOTA.map((c) => c.id);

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
        esNumeroONull(h.viento) &&
        esNumeroONull(h.direccion) &&
        esNumeroONull(h.rafagas) &&
        typeof h.rafagasParcial === "boolean" &&
        esNumeroONull(h.temperatura) &&
        esNumeroONull(h.humedad) &&
        esNumeroONull(h.temperatura80) &&
        esNumeroONull(h.lluvia) &&
        typeof h.lluviaParcial === "boolean" &&
        typeof h.esDeDia === "boolean",
    )
  );
}

/** Solo alturas dentro del rango del equipo: una fuera de rango daría un alcance que no es el que se ve. */
export function esConfiguracion(dato: unknown): dato is Configuracion {
  if (!esObjeto(dato) || !EQUIPOS_VALIDOS.includes(dato.equipo as Equipo)) return false;
  const perfil = EQUIPOS[dato.equipo as Equipo];
  return entre(dato.altura, perfil.alturaMinima, perfil.alturaMaxima) && GOTAS_VALIDAS.includes(dato.gota as ClaseGota);
}

export interface Conversion {
  config: Configuracion;
  /** Lo que cambió al convertirla, para decírselo al aplicador. Vacío si nada. */
  cambios: string[];
}

const DVM_V1 = { minimo: 20, maximo: 2000 };
const EQUIPOS_V1: Equipo[] = ["autopropulsado", "dron", "avion"];

/**
 * Convierte la configuración del formato v1 ({equipo, altura, dvm}). La gota pasa a la clase de DVM
 * más cercano, y a igual distancia a la más fina, que da más alcance. Null si no es una v1 válida.
 */
export function convertirConfiguracionV1(dato: unknown): Conversion | null {
  if (
    !esObjeto(dato) ||
    !EQUIPOS_V1.includes(dato.equipo as Equipo) ||
    !entre(dato.altura, 0.1, 20) ||
    !entre(dato.dvm, DVM_V1.minimo, DVM_V1.maximo)
  ) {
    return null;
  }
  const equipo = dato.equipo as Equipo;
  const dvm = dato.dvm;
  const perfil = EQUIPOS[equipo];
  const cambios: string[] = [];

  const clase = CLASES_GOTA.reduce((mejor, c) => (Math.abs(c.dvm - dvm) < Math.abs(mejor.dvm - dvm) ? c : mejor));
  if (clase.dvm !== dvm) {
    cambios.push(
      dvm < CLASES_GOTA[0].dvm
        ? `la gota muy fina pasó a fina, que es la más fina del modelo nuevo`
        : `la gota de ${dvm.toLocaleString("es-AR")} µm pasó a ${clase.nombre.toLowerCase()}`,
    );
  }

  const altura = Math.min(Math.max(dato.altura, perfil.alturaMinima), perfil.alturaMaxima);
  if (altura !== dato.altura) {
    cambios.push(`la altura pasó de ${dato.altura.toLocaleString("es-AR")} a ${altura.toLocaleString("es-AR")} m`);
  }

  return { config: { equipo, altura, gota: clase.id }, cambios };
}
