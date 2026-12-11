import { LOTE_DE_EJEMPLO } from "@/datos/ejemplo";
import { claveDeLugar, convertirPronostico, horaLocal } from "@/datos/pronostico";
import type { PerfilOpenMeteo, Pronostico, RespuestaOpenMeteo } from "@/datos/pronostico";
import { PERFIL_DE_EJEMPLO, TIEMPO_DE_EJEMPLO } from "@/datos/tiempoDeEjemplo";
import { centroDeLote } from "@/motor/geometria";
import type { Punto } from "@/motor/tipos";

/*
 * El pronóstico sale de Open-Meteo, y hay momentos en que no se puede traer: sin señal,
 * o en un WiFi compartido al que el servicio le corta las consultas. Para que el ejemplo
 * de Zavalla se pueda probar igual, la app trae guardados cuatro días de tiempo real.
 *
 * Son datos de ejemplo y la pantalla lo dice en cada hora. Nunca se guardan como si
 * fueran un pronóstico, y nunca se usan para el lote de un aplicador.
 */

/** El lugar del lote de ejemplo. Solo no alcanza para reconocerlo: un lote propio puede tener el mismo centro. */
export const CLAVE_DEL_EJEMPLO = claveDeLugar(centroDeLote(LOTE_DE_EJEMPLO));

/** El lote es el de ejemplo, esquina por esquina. */
export function esLoteDeEjemplo(lote: Punto[]): boolean {
  return (
    lote.length === LOTE_DE_EJEMPLO.length &&
    lote.every((p, i) => p.lat === LOTE_DE_EJEMPLO[i].lat && p.lon === LOTE_DE_EJEMPLO[i].lon)
  );
}

/**
 * Cuándo se muestran datos de ejemplo en lugar de un pronóstico. Siempre es solo en el
 * lote de ejemplo, y en dos casos: si el pedido falló y no hay un pronóstico real para
 * mostrar, o si la app se abrió como demostración.
 */
export function usaDatosDeEjemplo(
  claveDelLote: string,
  hayPronosticoReal: boolean,
  falloElPedido: boolean,
  esDemostracion = false,
): boolean {
  if (claveDelLote !== CLAVE_DEL_EJEMPLO) return false;
  return esDemostracion || (falloElPedido && !hayPronosticoReal);
}

/**
 * Arma un pronóstico con el tiempo de ejemplo, corrido para que empiece en la hora en
 * curso. Se alinea por la hora del día: así el sol, el calor de la tarde y la inversión
 * de la noche caen donde corresponde.
 */
export function pronosticoDeEjemplo(ahora = new Date()): Pronostico {
  const desfase = TIEMPO_DE_EJEMPLO.utc_offset_seconds;
  const marca = horaLocal(ahora, desfase);
  const horaDelDia = Number(marca.slice(11, 13));
  const primera = Date.parse(`${marca}:00Z`);

  const h = TIEMPO_DE_EJEMPLO.hourly;
  const desde = <T>(serie: T[]): T[] => serie.slice(horaDelDia);
  // Las fechas guardadas se reemplazan por las de ahora en adelante.
  const time = desde(h.time).map((_, i) => new Date(primera + i * 3_600_000).toISOString().slice(0, 16));
  const respuesta: RespuestaOpenMeteo = {
    utc_offset_seconds: desfase,
    hourly: {
      time,
      temperature_2m: desde(h.temperature_2m),
      relative_humidity_2m: desde(h.relative_humidity_2m),
      wind_speed_10m: desde(h.wind_speed_10m),
      wind_direction_10m: desde(h.wind_direction_10m),
      wind_gusts_10m: desde(h.wind_gusts_10m),
      precipitation: desde(h.precipitation),
      is_day: desde(h.is_day),
    },
  };
  const perfil: PerfilOpenMeteo = {
    hourly: {
      time,
      temperature_2m: desde(PERFIL_DE_EJEMPLO.hourly.temperature_2m),
      temperature_80m: desde(PERFIL_DE_EJEMPLO.hourly.temperature_80m),
    },
  };

  return {
    horas: convertirPronostico(respuesta, perfil, ahora),
    desfaseSegundos: desfase,
    traido: ahora.toISOString(),
  };
}
