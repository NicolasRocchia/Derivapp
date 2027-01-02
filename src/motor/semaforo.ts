import { deltaT as calcularDeltaT } from "./deltaT";
import { peor } from "./tipos";
import type { HoraClima, Nivel } from "./tipos";

/*
 * Semáforo de condiciones: cada variable da un nivel y la hora toma el peor.
 * Los umbrales son los de AgroConnect (Carrancio y Massaro, INTA EEA Oliveros), salvo
 * el techo rojo de ráfagas para el equipo terrestre, que es una regla propia.
 * El borde pertenece siempre al nivel más favorable: 15 km/h es verde, 20 es amarillo.
 *
 * Un dato que falta nunca da verde. Si falta lo mínimo para evaluar la hora (viento,
 * temperatura o humedad), la hora queda sin datos, salvo que lo que sí se sabe ya la ponga en rojo.
 */

export type Variable = "viento" | "rafagas" | "deltaT" | "lluvia" | "inversion" | "direccion" | "datos";

export interface Motivo {
  variable: Variable;
  nivel: Nivel;
  texto: string;
}

export type Inversion = "ninguna" | "posible" | "probable" | "sin-dato" | "sin-descartar";

export interface Semaforo {
  nivel: Nivel;
  /** Null si falta la temperatura o la humedad. */
  deltaT: number | null;
  inversion: Inversion;
  /** Viento por debajo de la calma: la deriva no tiene dirección. */
  calma: boolean;
  /** Falta viento, temperatura o humedad. */
  sinDatos: boolean;
  /** Un motivo por variable, también las que dan verde. */
  motivos: Motivo[];
}

export const VIENTO_CALMA = 3;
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
const AEREO: UmbralesEquipo = { vientoOk: 12, vientoPrecaucion: 15, rafagasOk: 15, rafagasPrecaucion: 20 };

const LLUVIA_PRECAUCION = 0.5;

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

/**
 * El viento acelera la evaporación, así que los cortes de Delta T bajan con el viento. Sin dato de
 * viento se usan los de la calma, los más amplios: así solo da rojo lo que es rojo con cualquier viento.
 * Por encima de 8 es rojo con cualquier viento, como en AgroConnect desde el 21/12 (criterio del
 * agrónomo asesor): en calma no hay franja amarilla arriba del óptimo.
 */
export function cortesDeltaT(viento: number | null): { optimoMin: number; optimoMax: number; marginalMax: number } {
  if (viento === null || viento <= 5) return { optimoMin: 2, optimoMax: 8, marginalMax: 8 };
  if (viento <= 10) return { optimoMin: 2, optimoMax: 6, marginalMax: 8 };
  return { optimoMin: 2, optimoMax: 4, marginalMax: 6 };
}

export function nivelDeltaT(deltaT: number, viento: number | null): Nivel {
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

export function inversionTermica(gradiente: number | null, esDeDia: boolean, viento: number | null): Inversion {
  if (viento === null) return "sin-dato";
  if (gradiente === null) return !esDeDia && viento < 8 ? "sin-descartar" : "sin-dato";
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
  "sin-descartar": "no",
};

const TEXTO_DE_INVERSION: Record<Inversion, string> = {
  ninguna: "Sin inversión térmica.",
  posible: "Posible inversión térmica.",
  "sin-dato": "Sin dato para descartar una inversión térmica.",
  probable: "Inversión térmica probable. El aire no se mezcla y la deriva viaja lejos.",
  "sin-descartar": "Sin dato para descartar una inversión térmica, de noche y con poco viento.",
};

const PARCIAL = " Falta el dato de la hora en curso.";

function textoViento(viento: number, nivel: Nivel): string {
  // Por debajo de 10 km/h el decimal importa: 4,6 es viento bajo y 5 ya no.
  const v = `${viento < 10 ? decimal(viento) : entero(viento)} km/h`;
  if (viento < VIENTO_CALMA) return `Calma, con viento de ${v}. La deriva queda flotando, sin dirección.`;
  if (viento < VIENTO_BAJO) return `Viento bajo, de ${v}.`;
  if (nivel === "ok") return `Viento de ${v}.`;
  if (nivel === "precaucion") return `Viento alto, de ${v}.`;
  return `Viento fuerte, de ${v}.`;
}

function textoDeltaT(deltaT: number, viento: number | null, nivel: Nivel): string {
  const d = `Delta T de ${decimal(deltaT)} °C`;
  if (nivel === "ok") return `${d}.`;
  const cortes = cortesDeltaT(viento);
  if (deltaT < cortes.optimoMin) return `${d}. Aire muy húmedo: la gota tarda en secarse.`;
  const rige = `${viento === null ? "Sin dato de viento, lo" : "Con este viento lo"} óptimo es de ${entero(cortes.optimoMin)} a ${entero(cortes.optimoMax)} °C`;
  return nivel === "precaucion"
    ? `${d}. ${rige}: las gotas más chicas empiezan a evaporarse antes de llegar.`
    : `${d}. ${rige}: las gotas más chicas se evaporan antes de llegar al cultivo.`;
}

function textoLluvia(lluvia: number | null): string {
  if (lluvia === null) return "Sin dato de precipitación.";
  if (!(lluvia > 0)) return "Sin precipitación.";
  return `Precipitación de ${decimal(lluvia)} mm entre esta hora y la anterior.`;
}

function faltantes(clima: HoraClima): string[] {
  const nombres: string[] = [];
  if (clima.viento === null) nombres.push("el viento");
  if (clima.temperatura === null) nombres.push("la temperatura");
  if (clima.humedad === null) nombres.push("la humedad");
  return nombres;
}

function enumerar(partes: string[]): string {
  return partes.length < 2 ? partes.join("") : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

/** Evalúa las condiciones de una hora. `aereo` elige los umbrales de dron y avión. */
export function evaluarCondiciones(clima: HoraClima, aereo: boolean): Semaforo {
  const deltaT =
    clima.temperatura !== null && clima.humedad !== null ? calcularDeltaT(clima.temperatura, clima.humedad) : null;
  const falta = faltantes(clima);
  const evaluada = inversionTermica(clima.gradiente, clima.esDeDia, clima.viento);
  // Una hora gris no pasa a rojo por otro dato que tampoco está.
  const inversion = evaluada === "sin-descartar" && falta.length > 0 ? "sin-dato" : evaluada;

  const motivos: Motivo[] = [];
  if (falta.length > 0) {
    motivos.push({ variable: "datos", nivel: "sin-datos", texto: `El pronóstico no trae ${enumerar(falta)} para esta hora.` });
  }

  if (clima.viento !== null) {
    const viento = nivelViento(clima.viento, aereo);
    motivos.push({ variable: "viento", nivel: viento, texto: textoViento(clima.viento, viento) });
  }

  const rafagas = peor(nivelRafagas(clima.rafagas, aereo), clima.rafagasParcial ? "precaucion" : "ok");
  motivos.push({
    variable: "rafagas",
    nivel: rafagas,
    texto: (clima.rafagas === null ? "Sin dato de ráfagas." : `Ráfagas de ${entero(clima.rafagas)} km/h.`) + (clima.rafagasParcial ? PARCIAL : ""),
  });

  if (deltaT !== null) {
    const nivel = nivelDeltaT(deltaT, clima.viento);
    motivos.push({ variable: "deltaT", nivel, texto: textoDeltaT(deltaT, clima.viento, nivel) });
  }

  const lluvia = peor(nivelLluvia(clima.lluvia), clima.lluviaParcial ? "precaucion" : "ok");
  motivos.push({ variable: "lluvia", nivel: lluvia, texto: textoLluvia(clima.lluvia) + (clima.lluviaParcial ? PARCIAL : "") });

  motivos.push({ variable: "inversion", nivel: NIVEL_DE_INVERSION[inversion], texto: TEXTO_DE_INVERSION[inversion] });

  const calma = clima.viento !== null && clima.viento < VIENTO_CALMA;
  if (clima.direccion === null && clima.viento !== null && !calma) {
    motivos.push({
      variable: "direccion",
      nivel: "precaucion",
      texto: "El pronóstico no trae la dirección del viento: no se puede saber hacia dónde va la deriva ni qué puntos alcanza.",
    });
  }

  return {
    nivel: peor(...motivos.map((m) => m.nivel)),
    deltaT,
    inversion,
    calma,
    sinDatos: falta.length > 0,
    motivos,
  };
}
