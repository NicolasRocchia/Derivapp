/** Nivel del semáforo. */
export type Nivel = "ok" | "precaucion" | "no";

const GRAVEDAD: Record<Nivel, number> = { ok: 0, precaucion: 1, no: 2 };

/** El peor de varios niveles: el semáforo de una hora es el peor de sus variables. */
export function peor(...niveles: Nivel[]): Nivel {
  let resultado: Nivel = "ok";
  for (const nivel of niveles) {
    if (GRAVEDAD[nivel] > GRAVEDAD[resultado]) resultado = nivel;
  }
  return resultado;
}

export type Equipo = "autopropulsado" | "dron" | "avion";

export type ClaseGota = "muy-fina" | "fina" | "media" | "gruesa" | "muy-gruesa" | "extra-gruesa";

/** Lo que elige el aplicador. */
export interface Configuracion {
  equipo: Equipo;
  /** Altura de aspersión, en metros sobre el techo del cultivo. */
  altura: number;
  /** Diámetro volumétrico mediano de la gota, en micrones. */
  dvm: number;
}

/** Una hora del pronóstico, en las unidades de Open-Meteo. */
export interface HoraClima {
  /** Hora local en formato ISO, por ejemplo "2026-11-29T08:00". Vale de esa hora a la siguiente. */
  hora: string;
  /**
   * El pronóstico no trae lo mínimo para evaluar esta hora: viento, temperatura o humedad.
   * La hora conserva su lugar en la tira, pero es roja y sus otros campos no valen.
   */
  sinDatos?: boolean;
  /** Viento sostenido a 10 m, en km/h. */
  viento: number;
  /** Dirección de donde viene el viento, en grados desde el norte. */
  direccion: number;
  /** Ráfagas máximas durante la hora y la anterior, en km/h. Null si el pronóstico no las trae. */
  rafagas: number | null;
  /** Temperatura a 2 m, en °C. */
  temperatura: number;
  /** Humedad relativa, en %. */
  humedad: number;
  /** Temperatura a 80 m, en °C. Null si el pronóstico no la trae. */
  temperatura80: number | null;
  /** Precipitación durante la hora y la anterior, en mm. Null si el pronóstico no la trae. */
  lluvia: number | null;
  esDeDia: boolean;
}

export interface Punto {
  lat: number;
  lon: number;
}
