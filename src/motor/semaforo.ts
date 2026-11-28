import { deltaT as calcularDeltaT } from "./deltaT";
import { peor } from "./tipos";
import type { HoraClima, Nivel } from "./tipos";

/*
 * Semáforo de condiciones: cada variable da un nivel y la hora toma el peor.
 * Los umbrales son los de AgroConnect (Carrancio y Massaro, INTA EEA Oliveros), salvo
 * el techo rojo de ráfagas para el autopropulsado, que es una regla propia.
 * El borde pertenece siempre al nivel más favorable: 15 km/h es verde, 20 es amarillo.
 *
 * Un dato que falta nunca da verde: lo que no se sabe es, como mínimo, amarillo.
 */

export type Variable = "viento" | "rafagas" | "deltaT" | "lluvia" | "inversion" | "datos";

export interface Motivo {
  variable: Variable;
  nivel: Nivel;
  texto: string;
}

export type Inversion = "ninguna" | "posible" | "probable" | "sin-dato";

export interface Semaforo {
  nivel: Nivel;
  deltaT: number;
  inversion: Inversion;
  /** Viento por debajo de la calma: la deriva no tiene dirección. */
  calma: boolean;
  /** El pronóstico no trae lo mínimo para evaluar la hora. */
  sinDatos: boolean;
  /** Un motivo por variable evaluada, también las que dan verde. */
  motivos: Motivo[];
}

const VIENTO_CALMA = 3;
const VIENTO_BAJO = 5;

interface UmbralesEquipo {
  vientoOk: number;
  vientoPrecaucion: number;
  rafagasOk: number;
  rafagasPrecaucion: number;
}

// En AgroConnect las ráfagas nunca ponen en rojo al equipo terrestre. Acá sí, por
// encima de 30 km/h: una hora con ráfagas de 60 no puede quedar en amarillo.
const TERRESTRE: UmbralesEquipo = { vientoOk: 15, vientoPrecaucion: 20, rafagasOk: 20, rafagasPrecaucion: 30 };
// Dron y avión: más estrictos con el viento y con las ráfagas.
const AEREO: UmbralesEquipo = { vientoOk: 12, vientoPrecaucion: 15, rafagasOk: 15, rafagasPrecaucion: 20 };

const LLUVIA_PRECAUCION = 0.5;

// El viento se lee en enteros. El Delta T y la lluvia, con un decimal.
const entero = (valor: number) => valor.toLocaleString("es-AR", { maximumFractionDigits: 0 });
const decimal = (valor: number) => valor.toLocaleString("es-AR", { maximumFractionDigits: 1 });

export function nivelViento(viento: number, aereo: boolean): Nivel {
  const u = aereo ? AEREO : TERRESTRE;
  if (viento < VIENTO_CALMA) return "no";
  if (viento < VIENTO_BAJO) return "precaucion";
  if (viento <= u.vientoOk) return "ok";
  if (viento <= u.vientoPrecaucion) return "precaucion";
  return "no";
}

export function nivelRafagas(rafagas: number | null, aereo: boolean): Nivel {
  if (rafagas === null) return "precaucion";
  const u = aereo ? AEREO : TERRESTRE;
  if (rafagas <= u.rafagasOk) return "ok";
  if (rafagas <= u.rafagasPrecaucion) return "precaucion";
  return "no";
}

/** El viento acelera la evaporación, así que los cortes de Delta T bajan con el viento. */
export function cortesDeltaT(viento: number): { optimoMin: number; optimoMax: number; marginalMax: number } {
  if (viento <= 5) return { optimoMin: 2, optimoMax: 8, marginalMax: 10 };
  if (viento <= 10) return { optimoMin: 2, optimoMax: 6, marginalMax: 8 };
  return { optimoMin: 2, optimoMax: 4, marginalMax: 6 };
}

export function nivelDeltaT(deltaT: number, viento: number): Nivel {
  const cortes = cortesDeltaT(viento);
  if (deltaT < cortes.optimoMin) return "precaucion";
  if (deltaT <= cortes.optimoMax) return "ok";
  if (deltaT <= cortes.marginalMax) return "precaucion";
  return "no";
}

export function nivelLluvia(lluvia: number | null): Nivel {
  if (lluvia === null) return "precaucion";
  if (!(lluvia > 0)) return "ok";
  return lluvia <= LLUVIA_PRECAUCION ? "precaucion" : "no";
}

/**
 * Inversión térmica, según el gradiente entre 80 m y 2 m. Con aire más caliente
 * arriba que abajo y poco viento, la deriva no se mezcla y viaja lejos.
 * Sin la temperatura a 80 m no se puede descartar: queda como dato faltante.
 */
export function inversionTermica(
  temperatura: number,
  temperatura80: number | null,
  esDeDia: boolean,
  viento: number,
): Inversion {
  if (temperatura80 === null) return "sin-dato";
  const gradiente = temperatura80 - temperatura;
  if (!esDeDia && gradiente > 0.5 && viento < 8) return "probable";
  if (!esDeDia && gradiente > 0 && viento < 12) return "posible";
  if (esDeDia && gradiente > 0.5 && viento < 8) return "posible";
  return "ninguna";
}

const NIVEL_DE_INVERSION: Record<Inversion, Nivel> = {
  ninguna: "ok",
  posible: "precaucion",
  "sin-dato": "precaucion",
  probable: "no",
};

const TEXTO_DE_INVERSION: Record<Inversion, string> = {
  ninguna: "Sin inversión térmica.",
  posible: "Posible inversión térmica.",
  "sin-dato": "Sin dato para descartar una inversión térmica.",
  probable: "Inversión térmica probable. El aire no se mezcla y la deriva viaja lejos.",
};

function textoViento(viento: number, nivel: Nivel): string {
  // Por debajo de 10 km/h el decimal importa: 4,6 es viento bajo y 5 ya no.
  const v = `${viento < 10 ? decimal(viento) : entero(viento)} km/h`;
  if (viento < VIENTO_CALMA) return `Calma, con viento de ${v}. La deriva queda flotando, sin dirección.`;
  if (viento < VIENTO_BAJO) return `Viento bajo, de ${v}.`;
  if (nivel === "ok") return `Viento de ${v}.`;
  if (nivel === "precaucion") return `Viento alto, de ${v}.`;
  return `Viento fuerte, de ${v}.`;
}

function textoDeltaT(deltaT: number, viento: number, nivel: Nivel): string {
  const d = `Delta T de ${decimal(deltaT)} °C`;
  if (nivel === "ok") return `${d}.`;
  if (deltaT < cortesDeltaT(viento).optimoMin) return `${d}. Aire muy húmedo: la gota tarda en secarse.`;
  if (nivel === "precaucion") return `${d}. La gota fina empieza a evaporarse antes de llegar.`;
  return `${d}. La gota fina se evapora antes de llegar al cultivo.`;
}

function textoLluvia(lluvia: number | null): string {
  if (lluvia === null) return "Sin dato de precipitación.";
  if (!(lluvia > 0)) return "Sin precipitación.";
  return `Precipitación de ${decimal(lluvia)} mm entre esta hora y la anterior.`;
}

/** Evalúa las condiciones de una hora. `aereo` elige los umbrales de dron y avión. */
export function evaluarCondiciones(clima: HoraClima, aereo: boolean): Semaforo {
  if (clima.sinDatos) {
    return {
      nivel: "no",
      deltaT: 0,
      inversion: "sin-dato",
      calma: false,
      sinDatos: true,
      motivos: [{ variable: "datos", nivel: "no", texto: "El pronóstico no trae datos para esta hora." }],
    };
  }

  const deltaT = calcularDeltaT(clima.temperatura, clima.humedad);
  const inversion = inversionTermica(clima.temperatura, clima.temperatura80, clima.esDeDia, clima.viento);

  const viento = nivelViento(clima.viento, aereo);
  const rafagas = nivelRafagas(clima.rafagas, aereo);
  const nivelDT = nivelDeltaT(deltaT, clima.viento);
  const lluvia = nivelLluvia(clima.lluvia);
  const nivelInversion = NIVEL_DE_INVERSION[inversion];

  const motivos: Motivo[] = [
    { variable: "viento", nivel: viento, texto: textoViento(clima.viento, viento) },
    {
      variable: "rafagas",
      nivel: rafagas,
      texto: clima.rafagas === null ? "Sin dato de ráfagas." : `Ráfagas de ${entero(clima.rafagas)} km/h.`,
    },
    { variable: "deltaT", nivel: nivelDT, texto: textoDeltaT(deltaT, clima.viento, nivelDT) },
    { variable: "lluvia", nivel: lluvia, texto: textoLluvia(clima.lluvia) },
    { variable: "inversion", nivel: nivelInversion, texto: TEXTO_DE_INVERSION[inversion] },
  ];

  return {
    nivel: peor(viento, rafagas, nivelDT, lluvia, nivelInversion),
    deltaT,
    inversion,
    calma: clima.viento < VIENTO_CALMA,
    sinDatos: false,
    motivos,
  };
}
