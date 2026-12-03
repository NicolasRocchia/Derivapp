import { bulboHumedo } from "./deltaT";
import type { ClaseGota, Equipo } from "./tipos";

/*
 * Alcance fraccion-r2 de AgroConnect (src/AgroConnect.API, commit 58bb204e), el mismo de la
 * app Android: metros hasta donde llega cerca de una milésima de la dosis. Las constantes y los
 * vectores de control vienen de allá: si cambia una, hay que cambiarla en los dos lados.
 */

export const PISO_METROS = 5;
export const ALCANCE_MAXIMO_METROS = 2000;
export const ALCANCE_REFERENCIA_METROS = 30;
export const DELTA_T_MINIMO = 2;
export const FACTOR_AVION = 15;

const KAPPA = 0.4;
const RUGOSIDAD = 0.03;
const STOKES = 3.0e-5;
const EVAPORACION = 80;
const DVM_REFERENCIA = 250;
const ANCHO_LOG_NORMAL = 0.62;
const REFERENCIA = { altura: 0.5, viento: 15, deltaT: 4 };

const FACTOR_DE_GOTA: Record<ClaseGota, number> = {
  fina: 2.5,
  media: 1,
  gruesa: 0.5,
  "muy-gruesa": 0.25,
  "extra-gruesa": 0.15,
};

export function factorDeGota(gota: ClaseGota): number {
  return FACTOR_DE_GOTA[gota];
}

/** Null en el avión: el modelo no usa su altura. */
export function rangoDeAltura(equipo: Equipo): { minima: number; maxima: number } | null {
  switch (equipo) {
    case "avion":
      return null;
    case "dron":
      return { minima: 1, maxima: 6 };
    case "mochila":
      return { minima: 0.2, maxima: 1.5 };
    default:
      return { minima: 0.3, maxima: 3 };
  }
}

export function alturaDePerfil(equipo: Equipo): number {
  if (equipo === "dron") return 3;
  if (equipo === "mochila") return 0.3;
  return 0.5;
}

export const acotar = (valor: number, minimo: number, maximo: number) => Math.min(Math.max(valor, minimo), maximo);

function funcionError(x: number): number {
  // Abramowitz y Stegun 7.1.26 (error < 1,5e-7), la misma aproximación de AgroConnect.
  const signo = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const polinomio =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return signo * (1 - polinomio * Math.exp(-a * a));
}

function normalAcumulada(z: number): number {
  return 0.5 * (1 + funcionError(z / Math.SQRT2));
}

/** Gotas más chicas que esto, en micrones, no llegan al cultivo: las evapora el aire o las levanta la turbulencia. */
export function diametroCritico(altura: number, viento: number, deltaT: number): number {
  const producto = altura * deltaT;
  const evaporacion = producto > 0 ? Math.pow((EVAPORACION * producto) / (STOKES / 2), 0.25) : 0;
  const friccion = viento > 0 ? (KAPPA * (viento / 3.6)) / Math.log(10 / RUGOSIDAD) : 0;
  return Math.sqrt(evaporacion * evaporacion + (KAPPA * friccion) / STOKES);
}

/** Parte del caldo de referencia, con DVM de 250 µm, que queda en el aire. De 0 a 1. */
export function fraccionEnAire(altura: number, viento: number, deltaT: number): number {
  const critico = diametroCritico(altura, viento, deltaT);
  return critico > 0 ? normalAcumulada(Math.log(critico / DVM_REFERENCIA) / ANCHO_LOG_NORMAL) : 0;
}

const FRACCION_REFERENCIA = fraccionEnAire(REFERENCIA.altura, REFERENCIA.viento, REFERENCIA.deltaT);

/** El Delta T que usa el alcance: nunca menos de 2 °C. No es el del semáforo, que sí distingue el aire muy húmedo. */
export function deltaTDelAlcance(temperatura: number, humedad: number): number {
  const deltaT = Math.max(DELTA_T_MINIMO, temperatura - bulboHumedo(temperatura, humedad));
  return Number.isFinite(deltaT) ? deltaT : DELTA_T_MINIMO;
}

export interface Alcance {
  metros: number;
  /** La altura con la que se calculó. Null en el avión. */
  alturaEfectiva: number | null;
  /** La altura pedida estaba fuera del rango del equipo y se usó el borde. */
  alturaAjustada: boolean;
  /** Dron y avión: no hay ensayos que midan con precisión hasta dónde llega su deriva. */
  aproximado: boolean;
  /** El cálculo daba más de 2.000 m: más allá no se evaluó. */
  recortado: boolean;
}

/** Con altura cero o negativa se usa la del perfil del equipo. */
export function calcularAlcance(
  equipo: Equipo,
  gota: ClaseGota,
  alturaPedida: number,
  viento: number,
  temperatura: number,
  humedad: number,
): Alcance {
  const alturaInformada = alturaPedida > 0;
  const altura = alturaInformada ? alturaPedida : alturaDePerfil(equipo);
  const deltaT = deltaTDelAlcance(temperatura, humedad);
  const rango = rangoDeAltura(equipo);
  const alturaEfectiva = rango ? acotar(altura, rango.minima, rango.maxima) : null;
  const factorDeEquipo = rango ? 1 : FACTOR_AVION;

  const bruto =
    (ALCANCE_REFERENCIA_METROS *
      factorDeGota(gota) *
      factorDeEquipo *
      fraccionEnAire(alturaEfectiva ?? REFERENCIA.altura, viento, deltaT)) /
    FRACCION_REFERENCIA;

  return {
    metros: acotar(bruto, PISO_METROS, ALCANCE_MAXIMO_METROS),
    alturaEfectiva,
    alturaAjustada: alturaInformada && alturaEfectiva !== null && Math.abs(alturaEfectiva - altura) > 1e-9,
    aproximado: equipo === "dron" || equipo === "avion",
    recortado: bruto > ALCANCE_MAXIMO_METROS,
  };
}

/**
 * Parte del caldo que no llega al cultivo, de 0 a 1: la misma fracción con la que se escala el
 * alcance, así que con la mitad de fracción hay la mitad de metros. En el avión, como el alcance,
 * no depende de la altura.
 */
export function fraccionPerdida(equipo: Equipo, gota: ClaseGota, altura: number, viento: number, temperatura: number, humedad: number): number {
  const rango = rangoDeAltura(equipo);
  const efectiva = rango ? acotar(altura > 0 ? altura : alturaDePerfil(equipo), rango.minima, rango.maxima) : REFERENCIA.altura;
  return Math.min(1, fraccionEnAire(efectiva, viento, deltaTDelAlcance(temperatura, humedad)) * factorDeGota(gota));
}
