import { numero } from "@/lib/formato";
import { CLASES_GOTA, EQUIPOS, configuracionInicial } from "@/motor/equipos";
import type { Alcance } from "@/motor/equipos";
import type { HoraEnLote } from "@/motor/lote";
import type { Configuracion, Nivel } from "@/motor/tipos";

/** Lo que dice el cartel según el color de la hora. */
export const TITULO: Record<Nivel, string> = {
  ok: "Buen momento para aplicar",
  precaucion: "Se puede, con precaución",
  no: "No conviene aplicar",
};

export const CARTEL: Record<Nivel, string> = {
  ok: "border-ok bg-ok/10",
  precaucion: "border-precaucion bg-precaucion/10",
  no: "border-no bg-no/10",
};

export const FONDO: Record<Nivel, string> = { ok: "bg-ok", precaucion: "bg-precaucion", no: "bg-no" };

/** "67 m", o "entre 67 y 153 m" cuando el equipo da un rango. */
export function textoDeDistancia(alcance: Alcance): string {
  if (alcance.maximo > alcance.minimo) return `entre ${numero(alcance.minimo)} y ${numero(alcance.maximo)} m`;
  return alcance.minimo < 1 ? "menos de 1 m" : `${numero(alcance.minimo)} m`;
}

export function textoDeAlcance(hora: HoraEnLote, config: Configuracion): string {
  const { alcance, diametroCritico, fraccionEnAire } = hora.evaluacion;
  if (alcance === null) return "Deriva difusa, de dirección incierta. No se dibuja zona.";
  const aproximado = EQUIPOS[config.equipo].aproximado ? " (aproximado)" : "";
  return (
    `Alcance estimado: ${textoDeDistancia(alcance)}${aproximado}. ` +
    `Las gotas de menos de ${numero(diametroCritico)} µm no llegan al cultivo: ` +
    `son el ${numero(fraccionEnAire * 100, 1)} % del caldo.`
  );
}

/** "Autopropulsado · 0,5 m · gota media", con la marca de personalizado si se movió algo. */
export function textoDeConfiguracion(config: Configuracion): string {
  const clase = CLASES_GOTA.find((c) => c.dvm === config.dvm);
  const gota = clase ? `gota ${clase.nombre.toLowerCase()}` : `gota de ${numero(config.dvm)} µm`;
  const inicial = configuracionInicial(config.equipo);
  const personalizado = inicial.altura !== config.altura || inicial.dvm !== config.dvm ? " (personalizado)" : "";
  return `${EQUIPOS[config.equipo].nombre}${personalizado} · ${numero(config.altura, 1)} m · ${gota}`;
}
