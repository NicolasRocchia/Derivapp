/**
 * Nivel de una hora. "sin-datos" es que el pronóstico no trae lo mínimo para evaluarla y no
 * hay ningún motivo conocido para el rojo: no es verde ni amarillo, y no entra en una ventana.
 */
export type Nivel = "ok" | "precaucion" | "sin-datos" | "no";

const GRAVEDAD: Record<Nivel, number> = { ok: 0, precaucion: 1, "sin-datos": 2, no: 3 };

/** El peor de varios niveles: el de una hora es el peor de sus variables. */
export function peor(...niveles: Nivel[]): Nivel {
  let resultado: Nivel = "ok";
  for (const nivel of niveles) {
    if (GRAVEDAD[nivel] > GRAVEDAD[resultado]) resultado = nivel;
  }
  return resultado;
}

export type Equipo = "autopropulsado" | "dron" | "avion" | "mochila";

export type ClaseGota = "fina" | "media" | "gruesa" | "muy-gruesa" | "extra-gruesa";

/** Lo que elige el aplicador. */
export interface Configuracion {
  equipo: Equipo;
  /** Altura de aspersión, en metros sobre el techo del cultivo. */
  altura: number;
  gota: ClaseGota;
}

/** Una hora del pronóstico, en las unidades de Open-Meteo. Lo que el pronóstico no trae queda en null. */
export interface HoraClima {
  /** Hora local en formato ISO, por ejemplo "2026-11-29T08:00". Vale de esa hora a la siguiente. */
  hora: string;
  /** Viento sostenido a 10 m, en km/h. */
  viento: number | null;
  /** Dirección de donde viene el viento, en grados desde el norte. */
  direccion: number | null;
  /** Ráfagas máximas durante la hora y la anterior, en km/h. */
  rafagas: number | null;
  /** Falta el dato de ráfagas de la hora en curso: lo que hay es solo el de la anterior. */
  rafagasParcial: boolean;
  /** Temperatura a 2 m, en °C. */
  temperatura: number | null;
  /** Humedad relativa, en %. */
  humedad: number | null;
  /** Temperatura a 80 m menos temperatura a 2 m, las dos del mismo modelo, en °C. */
  gradiente: number | null;
  /** Precipitación durante la hora y la anterior, en mm. */
  lluvia: number | null;
  /** Falta el dato de precipitación de la hora en curso. */
  lluviaParcial: boolean;
  esDeDia: boolean;
}

export interface Punto {
  lat: number;
  lon: number;
}
