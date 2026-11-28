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

/** El mayor de dos datos que pueden faltar. Null solo si faltan los dos. */
function elMayor(a: number | null | undefined, b: number | null | undefined): number | null {
  if (a == null && b == null) return null;
  return Math.max(a ?? Number.NEGATIVE_INFINITY, b ?? Number.NEGATIVE_INFINITY);
}

/**
 * Convierte la respuesta en las próximas 72 horas, empezando por la hora en curso.
 * Cada fila vale desde su marca hasta la siguiente.
 *
 * Open-Meteo informa el viento, la temperatura y la humedad del instante de la marca,
 * pero las ráfagas y la precipitación de la hora ANTERIOR. Lo que pasa durante la fila
 * está en la marca siguiente, así que se toma lo peor de las dos: la hora en curso y
 * la que acaba de pasar, que deja el follaje mojado.
 *
 * Un dato que falta queda como null, nunca como un valor inocente. Y una hora sin
 * viento, temperatura o humedad no se descarta: conserva su lugar, marcada sin datos,
 * para que dos horas verdes separadas por un hueco no parezcan una ventana continua.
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
    const esDeDia = h.is_day[i] === 1;

    if (viento == null || direccion == null || temperatura == null || humedad == null) {
      horas.push({
        hora: h.time[i],
        sinDatos: true,
        viento: 0,
        direccion: 0,
        rafagas: null,
        temperatura: 0,
        humedad: 0,
        temperatura80: null,
        lluvia: null,
        esDeDia,
      });
      continue;
    }

    horas.push({
      hora: h.time[i],
      viento,
      direccion,
      rafagas: elMayor(h.wind_gusts_10m[i], h.wind_gusts_10m[i + 1]),
      temperatura,
      humedad,
      temperatura80: h.temperature_80m[i] ?? null,
      lluvia: elMayor(h.precipitation[i], h.precipitation[i + 1]),
      esDeDia,
    });
  }
  return horas;
}

/** Hasta esta antigüedad, un pronóstico puede dar verde. */
export const HORAS_DE_FRESCURA = 3;
/** Más viejo que esto, un pronóstico ya no se muestra. */
export const HORAS_DE_VIGENCIA = 12;

export type Frescura = "fresco" | "viejo" | "vencido";

/**
 * Qué tan viejo es un pronóstico. Uno fresco se usa tal cual. Uno viejo se muestra
 * con aviso y sin horas verdes. Uno vencido no se muestra.
 */
export function frescura(traido: string, ahora: Date): Frescura {
  const horas = (ahora.getTime() - Date.parse(traido)) / 3_600_000;
  // La comparación también deja como vencida una fecha que no se pudo leer.
  if (!(horas <= HORAS_DE_VIGENCIA)) return "vencido";
  return horas > HORAS_DE_FRESCURA ? "viejo" : "fresco";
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

/** Cuánto se espera la respuesta antes de darla por perdida, en milisegundos. */
const ESPERA_MAXIMA = 12_000;

/**
 * Open-Meteo rechazó el pedido porque llegaron demasiadas consultas desde la misma
 * red. Pasa en un WiFi compartido por mucha gente, y no se arregla revisando la
 * conexión: por eso se distingue de las demás fallas.
 */
export class ServicioSaturado extends Error {}

/**
 * Pide el pronóstico horario para un lugar. No hace falta clave.
 * Las coordenadas viajan con dos decimales, cerca de un kilómetro: alcanza para la
 * grilla del pronóstico y no revela dónde está exactamente el lote.
 */
export async function traerPronostico(lugar: Punto, ahora = new Date()): Promise<Pronostico> {
  const parametros = new URLSearchParams({
    latitude: lugar.lat.toFixed(2),
    longitude: lugar.lon.toFixed(2),
    hourly: VARIABLES.join(","),
    wind_speed_unit: "kmh",
    timezone: "auto",
    forecast_days: "4",
  });

  // Sin este límite, una conexión que no responde dejaría la pantalla esperando para siempre.
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), ESPERA_MAXIMA);
  try {
    const respuesta = await fetch(`${SERVICIO}?${parametros}`, { signal: corte.signal });
    if (respuesta.status === 429) throw new ServicioSaturado("Open-Meteo no acepta más consultas desde esta red");
    if (!respuesta.ok) throw new Error(`Open-Meteo respondió ${respuesta.status}`);
    const datos = (await respuesta.json()) as RespuestaOpenMeteo;
    const horas = convertirPronostico(datos, ahora);
    // Una respuesta sin horas útiles es una falla: no debe pisar un respaldo bueno.
    if (!horas.some((hora) => !hora.sinDatos)) throw new Error("Open-Meteo respondió sin horas para evaluar");
    return { horas, desfaseSegundos: datos.utc_offset_seconds, traido: ahora.toISOString() };
  } finally {
    clearTimeout(reloj);
  }
}
