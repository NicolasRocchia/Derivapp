import type { HoraClima, Punto } from "@/motor/tipos";

const SERVICIO = "https://api.open-meteo.com/v1/forecast";

const VARIABLES = [
  "temperature_2m",
  "relative_humidity_2m",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "temperature_80m",
  "precipitation",
  "is_day",
] as const;

type Serie = (number | null)[];

/** La parte de la respuesta de Open-Meteo que se usa. */
export interface RespuestaOpenMeteo {
  utc_offset_seconds: number;
  hourly: { time: string[] } & Record<(typeof VARIABLES)[number], Serie>;
}

/** Un pronóstico ya convertido, con lo necesario para volver a usarlo más tarde. */
export interface Pronostico {
  horas: HoraClima[];
  /** Diferencia entre la hora del lugar y la hora UTC, en segundos. */
  desfaseSegundos: number;
  /** Cuándo se pidió, en formato ISO. */
  traido: string;
}

export const HORAS_DE_PRONOSTICO = 72;

/** La hora en punto del lugar del pronóstico, escrita como Open-Meteo: "2026-11-28T11:00". */
export function horaLocal(ahora: Date, desfaseSegundos: number): string {
  return `${new Date(ahora.getTime() + desfaseSegundos * 1000).toISOString().slice(0, 13)}:00`;
}

/**
 * Convierte la respuesta en las próximas 72 horas, empezando por la hora en curso.
 * Las horas sin viento, temperatura o humedad se descartan: sin eso no hay semáforo.
 */
export function convertirPronostico(respuesta: RespuestaOpenMeteo, ahora: Date): HoraClima[] {
  const h = respuesta.hourly;
  const desde = Math.max(0, h.time.indexOf(horaLocal(ahora, respuesta.utc_offset_seconds)));
  const horas: HoraClima[] = [];

  for (let i = desde; i < h.time.length && horas.length < HORAS_DE_PRONOSTICO; i++) {
    const viento = h.wind_speed_10m[i];
    const direccion = h.wind_direction_10m[i];
    const temperatura = h.temperature_2m[i];
    const humedad = h.relative_humidity_2m[i];
    if (viento == null || direccion == null || temperatura == null || humedad == null) continue;

    horas.push({
      hora: h.time[i],
      viento,
      direccion,
      rafagas: h.wind_gusts_10m[i] ?? viento,
      temperatura,
      humedad,
      temperatura80: h.temperature_80m[i] ?? null,
      lluvia: h.precipitation[i] ?? 0,
      esDeDia: h.is_day[i] === 1,
    });
  }
  return horas;
}

/**
 * De un pronóstico guardado, las horas que todavía no pasaron. Las horas se comparan
 * como texto: en el formato de Open-Meteo, el orden alfabético es el orden del tiempo.
 */
export function horasVigentes(horas: HoraClima[], desfaseSegundos: number, ahora: Date): HoraClima[] {
  const desde = horaLocal(ahora, desfaseSegundos);
  return horas.filter((h) => h.hora >= desde);
}

/** Identifica un lugar con unos 100 m de precisión, para saber si lo guardado es de este lote. */
export function claveDeLugar(lugar: Punto): string {
  return `${lugar.lat.toFixed(3)},${lugar.lon.toFixed(3)}`;
}

/** Pide el pronóstico horario para un lugar. No hace falta clave. */
export async function traerPronostico(lugar: Punto, ahora = new Date()): Promise<Pronostico> {
  const parametros = new URLSearchParams({
    latitude: lugar.lat.toFixed(4),
    longitude: lugar.lon.toFixed(4),
    hourly: VARIABLES.join(","),
    wind_speed_unit: "kmh",
    timezone: "auto",
    forecast_days: "4",
  });
  const respuesta = await fetch(`${SERVICIO}?${parametros}`);
  if (!respuesta.ok) throw new Error(`Open-Meteo respondió ${respuesta.status}`);
  const datos = (await respuesta.json()) as RespuestaOpenMeteo;
  return {
    horas: convertirPronostico(datos, ahora),
    desfaseSegundos: datos.utc_offset_seconds,
    traido: ahora.toISOString(),
  };
}
