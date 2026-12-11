import type { HoraClima, Punto } from "@/motor/tipos";

const SERVICIO = "https://api.open-meteo.com/v1/forecast";

const VARIABLES = [
  "temperature_2m",
  "relative_humidity_2m",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "precipitation",
  "is_day",
] as const;

/*
 * La selección automática de Open-Meteo toma la temperatura a 2 m y la de 80 m de modelos
 * distintos, y esa resta inventa inversiones. El gradiente sale de un pedido aparte, con las
 * dos del mismo modelo.
 */
const MODELO_DE_INVERSION = "icon_global";
const VARIABLES_DE_INVERSION = ["temperature_2m", "temperature_80m"] as const;

type Serie = (number | null)[];

/** La parte de la respuesta de Open-Meteo que se usa. */
export interface RespuestaOpenMeteo {
  utc_offset_seconds: number;
  hourly: { time: string[] } & Record<(typeof VARIABLES)[number], Serie>;
}

export interface PerfilOpenMeteo {
  hourly: { time: string[] } & Record<(typeof VARIABLES_DE_INVERSION)[number], Serie>;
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

const dato = (serie: Serie | undefined, i: number): number | null => {
  const valor = serie?.[i];
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
};

/** El mayor de dos datos que pueden faltar. Null solo si faltan los dos. */
function elMayor(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.max(a, b);
}

function gradientes(perfil: PerfilOpenMeteo | null): Map<string, number> {
  const porHora = new Map<string, number>();
  perfil?.hourly?.time?.forEach((hora, i) => {
    const abajo = dato(perfil.hourly.temperature_2m, i);
    const arriba = dato(perfil.hourly.temperature_80m, i);
    if (abajo !== null && arriba !== null) porHora.set(hora, arriba - abajo);
  });
  return porHora;
}

/**
 * Convierte la respuesta en las próximas 72 horas, empezando por la hora en curso.
 * Cada fila vale desde su marca hasta la siguiente.
 *
 * Open-Meteo informa el viento, la temperatura y la humedad del instante de la marca,
 * pero las ráfagas y la precipitación de la hora ANTERIOR. Lo que pasa durante la fila
 * está en la marca siguiente, así que se toma lo peor de las dos: la hora en curso y
 * la que acaba de pasar, que deja el follaje mojado. Si la siguiente falta, el dato queda
 * marcado como parcial.
 *
 * Un dato que falta queda como null, nunca como un valor inocente, y la hora conserva su
 * lugar: dos horas verdes separadas por un hueco no pueden parecer una ventana continua.
 */
export function convertirPronostico(
  respuesta: RespuestaOpenMeteo,
  perfil: PerfilOpenMeteo | null,
  ahora: Date,
): HoraClima[] {
  const h = respuesta.hourly;
  const porHora = gradientes(perfil);
  const desde = Math.max(0, h.time.indexOf(horaLocal(ahora, respuesta.utc_offset_seconds)));
  const horas: HoraClima[] = [];

  for (let i = desde; i < h.time.length && horas.length < HORAS_DE_PRONOSTICO; i++) {
    const rafagas = dato(h.wind_gusts_10m, i);
    const rafagasSiguiente = dato(h.wind_gusts_10m, i + 1);
    const lluvia = dato(h.precipitation, i);
    const lluviaSiguiente = dato(h.precipitation, i + 1);
    horas.push({
      hora: h.time[i],
      viento: dato(h.wind_speed_10m, i),
      direccion: dato(h.wind_direction_10m, i),
      rafagas: elMayor(rafagas, rafagasSiguiente),
      rafagasParcial: rafagas !== null && rafagasSiguiente === null,
      temperatura: dato(h.temperature_2m, i),
      humedad: dato(h.relative_humidity_2m, i),
      gradiente: porHora.get(h.time[i]) ?? null,
      lluvia: elMayor(lluvia, lluviaSiguiente),
      lluviaParcial: lluvia !== null && lluviaSiguiente === null,
      esDeDia: h.is_day[i] === 1,
    });
  }
  return horas;
}

/** La hora trae lo mínimo para evaluarla: viento, temperatura y humedad. */
export function tieneLoMinimo(hora: HoraClima): boolean {
  return hora.viento !== null && hora.temperatura !== null && hora.humedad !== null;
}

/** Algún dato que puede poner la hora en rojo, aunque falte lo mínimo para evaluarla entera. */
export function tieneAlgunDato(hora: HoraClima): boolean {
  return [hora.viento, hora.rafagas, hora.temperatura, hora.humedad, hora.lluvia].some((dato) => dato !== null);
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

/** Si solo falla este pedido, el pronóstico igual sirve: la inversión queda como dato faltante. */
async function traerPerfil(parametros: URLSearchParams, signal: AbortSignal): Promise<PerfilOpenMeteo | null> {
  const propios = new URLSearchParams(parametros);
  propios.set("hourly", VARIABLES_DE_INVERSION.join(","));
  propios.set("models", MODELO_DE_INVERSION);
  try {
    const respuesta = await fetch(`${SERVICIO}?${propios}`, { signal });
    return respuesta.ok ? ((await respuesta.json()) as PerfilOpenMeteo) : null;
  } catch {
    return null;
  }
}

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
    const pedidoDelPerfil = traerPerfil(parametros, corte.signal);
    const respuesta = await fetch(`${SERVICIO}?${parametros}`, { signal: corte.signal });
    if (respuesta.status === 429) throw new ServicioSaturado("Open-Meteo no acepta más consultas desde esta red");
    if (!respuesta.ok) throw new Error(`Open-Meteo respondió ${respuesta.status}`);
    const datos = (await respuesta.json()) as RespuestaOpenMeteo;
    const horas = convertirPronostico(datos, await pedidoDelPerfil, ahora);
    // Una respuesta vacía es una falla y no pisa el respaldo. Una con datos parciales sí lo pisa:
    // ráfagas de 50 km/h sin humedad siguen siendo rojo, y el respaldo podía decir verde.
    if (!horas.some(tieneAlgunDato)) throw new Error("Open-Meteo respondió sin datos");
    return { horas, desfaseSegundos: datos.utc_offset_seconds, traido: ahora.toISOString() };
  } finally {
    clearTimeout(reloj);
  }
}
