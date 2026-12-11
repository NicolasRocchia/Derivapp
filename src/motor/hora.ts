import { calcularAlcance, diametroCritico, fraccionPerdida } from "./alcance";
import type { Alcance } from "./alcance";
import { EQUIPOS, semiapertura } from "./equipos";
import type { PuntoSensible } from "./lote";
import { evaluarCondiciones } from "./semaforo";
import type { Inversion, Semaforo } from "./semaforo";
import { peor } from "./tipos";
import type { Configuracion, HoraClima, Nivel, Punto } from "./tipos";
import { calcularZona, puntosDentroDelLote } from "./zona";
import type { Alcanzado } from "./zona";

/** Por qué una hora no tiene zona dibujada. */
export type SinZona = "sin-datos" | "calma" | "inversion" | "inversion-sin-descartar" | "sin-direccion" | "sin-lote";

const ZONA_DIFUSA: Partial<Record<Inversion, SinZona>> = {
  probable: "inversion",
  "sin-descartar": "inversion-sin-descartar",
};

export interface HoraEvaluada {
  clima: HoraClima;
  semaforo: Semaforo;
  /** Hacia dónde va la deriva, en grados desde el norte. Null sin dirección o en calma. */
  rumboDeriva: number | null;
  /** Null si falta lo mínimo para calcularlo, o si la deriva es difusa: calma o inversión probable. */
  alcance: Alcance | null;
  semiapertura: number;
  /** Las piezas de la zona. Null si no hay zona. */
  zona: Punto[][] | null;
  sinZona: SinZona | null;
  /** Los puntos alcanzados, del más cercano al más lejano. */
  alcanzados: Alcanzado[];
  /**
   * Los puntos fuera del lote no se pudieron revisar: no hay zona, pero sí lote y puntos. Que
   * no figuren como alcanzados no quiere decir que la deriva no los alcance.
   */
  puntosSinRevisar: boolean;
  /** Parte del caldo que no llega al cultivo, de 0 a 1. Null sin datos. */
  fraccionPerdida: number | null;
  /** En micrones. Null sin datos. */
  diametroCritico: number | null;
  /** El peor nivel entre el clima y lo que la zona alcanza. */
  color: Nivel;
}

/**
 * Con calma o inversión probable la deriva no tiene dirección: dibujar una zona daría una falsa
 * seguridad a todo lo que quede fuera de ella. Lo que sí se sabe sin zona se mantiene: un punto
 * dentro del lote se alcanza con cualquier viento.
 */
export function evaluarHora(
  clima: HoraClima,
  config: Configuracion,
  lote: Punto[],
  puntos: PuntoSensible[],
): HoraEvaluada {
  const semaforo = evaluarCondiciones(clima, EQUIPOS[config.equipo].aereo);
  const apertura = semiapertura(config.equipo, config.gota);
  const adentro = puntosDentroDelLote(lote, puntos);
  // Sin lote o sin zona, ningún punto de afuera quedó revisado.
  const sinRevisar = puntos.length > adentro.length;
  const base = {
    clima,
    semaforo,
    semiapertura: apertura,
    rumboDeriva: null,
    alcance: null,
    zona: null,
    fraccionPerdida: null,
    diametroCritico: null,
  };

  const { viento, temperatura, humedad, direccion } = clima;
  if (viento === null || temperatura === null || humedad === null) {
    return conPuntos({ ...base, sinZona: "sin-datos" }, adentro, sinRevisar);
  }

  const fisica = {
    fraccionPerdida: fraccionPerdida(config.equipo, config.gota, config.altura, viento, temperatura, humedad),
    diametroCritico: diametroCritico(config.altura, viento, semaforo.deltaT ?? 0),
  };

  const difusa = semaforo.calma ? "calma" : ZONA_DIFUSA[semaforo.inversion];
  if (difusa) {
    return conPuntos({ ...base, ...fisica, sinZona: difusa }, adentro, sinRevisar);
  }

  const alcance = calcularAlcance(config.equipo, config.gota, config.altura, viento, temperatura, humedad);
  if (direccion === null) {
    return conPuntos({ ...base, ...fisica, alcance, sinZona: "sin-direccion" }, adentro, sinRevisar);
  }

  const rumboDeriva = (direccion + 180) % 360;
  if (lote.length < 3) {
    return conPuntos({ ...base, ...fisica, alcance, rumboDeriva, sinZona: "sin-lote" }, [], sinRevisar);
  }

  const zona = calcularZona(lote, rumboDeriva, alcance.metros, apertura, puntos);
  return conPuntos({ ...base, ...fisica, alcance, rumboDeriva, zona: zona.piezas, sinZona: null }, zona.alcanzados, false);
}

function conPuntos(
  parcial: Omit<HoraEvaluada, "alcanzados" | "puntosSinRevisar" | "color">,
  alcanzados: Alcanzado[],
  puntosSinRevisar: boolean,
): HoraEvaluada {
  const ordenados = [...alcanzados].sort((a, b) => a.distancia - b.distancia);
  let color = parcial.semaforo.nivel;
  if (ordenados.length > 0) color = "no";
  else if (puntosSinRevisar) color = peor(color, "precaucion");
  if (parcial.alcance?.recortado) color = peor(color, "precaucion");
  return { ...parcial, alcanzados: ordenados, puntosSinRevisar, color };
}
