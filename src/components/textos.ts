import { numero } from "@/lib/formato";
import { CLASES_GOTA, EQUIPOS, configuracionInicial } from "@/motor/equipos";
import type { Alcance } from "@/motor/equipos";
import type { HoraEnLote } from "@/motor/lote";
import type { Variable } from "@/motor/semaforo";
import type { Configuracion, Nivel } from "@/motor/tipos";

/**
 * Lo que dice el cartel según el color de la hora. Describe las condiciones, no da
 * permiso: la decisión de aplicar es del aplicador, con su receta y su ordenanza.
 */
export const TITULO: Record<Nivel, string> = {
  ok: "Condiciones favorables",
  precaucion: "Condiciones marginales",
  no: "No recomendado",
};

export const CARTEL: Record<Nivel, string> = {
  ok: "border-ok bg-ok/10",
  precaucion: "border-precaucion bg-precaucion/10",
  no: "border-no bg-no/10",
};

export const FONDO: Record<Nivel, string> = { ok: "bg-ok", precaucion: "bg-precaucion", no: "bg-no" };

const NOMBRE_DE_VARIABLE: Record<Variable, string> = {
  viento: "viento",
  rafagas: "ráfagas",
  deltaT: "Delta T",
  lluvia: "precipitación",
  inversion: "inversión térmica",
  datos: "sin datos del pronóstico",
};

/**
 * Por qué la hora tiene ese color, en pocas palabras, para decirlo en el cartel:
 * "Delta T · ráfagas", o "la deriva llega a un punto sensible". Solo entra lo que pesa
 * tanto como el color de la hora: en una hora roja no se nombra lo que apenas es amarillo.
 * Vacío si la hora es verde.
 */
export function causasDe(hora: HoraEnLote): string {
  if (hora.color === "ok") return "";
  const causas: string[] = [];
  if (hora.color === "no" && hora.alcanzados.length > 0) causas.push("la deriva llega a un punto sensible");
  if (hora.color === "precaucion" && hora.alcanzadosSoloMaximo.length > 0) {
    causas.push("el alcance máximo llega a un punto sensible");
  }
  for (const motivo of hora.evaluacion.semaforo.motivos) {
    if (motivo.nivel === hora.color) causas.push(NOMBRE_DE_VARIABLE[motivo.variable]);
  }
  return causas.join(" · ");
}

/**
 * Redondea los metros para no aparentar una precisión que el modelo no tiene:
 * 68 pasa a 70, 152 a 150 y 2.640 a 2.600.
 */
export function redondearMetros(metros: number): number {
  if (metros < 10) return Math.round(metros);
  if (metros < 100) return Math.round(metros / 5) * 5;
  if (metros < 1000) return Math.round(metros / 10) * 10;
  return Math.round(metros / 100) * 100;
}

/** "unos 70 m", o "entre unos 50 y 120 m" cuando el equipo da un rango. */
export function textoDeDistancia(alcance: Alcance): string {
  const minimo = redondearMetros(alcance.minimo);
  const maximo = redondearMetros(alcance.maximo);
  if (alcance.maximo < 1) return "menos de 1 m";
  if (maximo > minimo) {
    return alcance.minimo < 1 ? `hasta unos ${numero(maximo)} m` : `entre unos ${numero(minimo)} y ${numero(maximo)} m`;
  }
  return `unos ${numero(maximo)} m`;
}

export function textoDeAlcance(hora: HoraEnLote, config: Configuracion): string {
  const { alcance, diametroCritico, fraccionEnAire } = hora.evaluacion;
  if (alcance === null) return "Deriva difusa, de dirección incierta. No se dibuja zona.";
  const aproximado = EQUIPOS[config.equipo].aproximado ? " (aproximado)" : "";
  const porcentaje = fraccionEnAire * 100;
  return (
    `Alcance orientativo: ${textoDeDistancia(alcance)}${aproximado}. ` +
    `No llegan al cultivo las gotas de menos de unos ${numero(Math.round(diametroCritico / 5) * 5)} µm: ` +
    `cerca del ${numero(porcentaje, porcentaje < 10 ? 1 : 0)} % del caldo.`
  );
}

/** "Autopropulsado · 0,5 m · gota media", con la marca de personalizado si se movió algo. */
export function textoDeConfiguracion(config: Configuracion): string {
  const clase = CLASES_GOTA.find((c) => c.dvm === config.dvm);
  const gota = clase ? `gota ${clase.nombre.toLowerCase()}` : `gota de ${numero(config.dvm)} µm`;
  const inicial = configuracionInicial(config.equipo);
  const personalizado = inicial.altura !== config.altura || inicial.dvm !== config.dvm ? " (personalizado)" : "";
  // El espacio entre el número y la unidad no se parte: "0,5" no puede quedar en un renglón y "m" en otro.
  return `${EQUIPOS[config.equipo].nombre}${personalizado} · ${numero(config.altura, 1)} m · ${gota}`;
}
