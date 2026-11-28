/*
 * Motor de deriva: cinco fórmulas cerradas, sin simulación.
 * Diámetros en micrones, altura en metros, viento en km/h a 10 m y Delta T en °C.
 *
 * Es un modelo orientativo. Sirve para comparar horas y configuraciones,
 * no para predecir metros exactos.
 */

/** Constante de von Kármán. */
const KAPPA = 0.4;
/** Rugosidad de un terreno abierto con cultivo bajo, en metros. */
export const RUGOSIDAD = 0.03;
/** Velocidad de caída de Stokes: m/s por cada µm² de diámetro al cuadrado. */
export const STOKES = 3.0e-5;
/** Lo que pierde d² por segundo y por grado de Delta T, en µm². */
export const EVAPORACION = 80;
/** Desvío estándar del logaritmo natural del diámetro, en una distribución por volumen. */
const ANCHO = 0.62;
/** Distancia a la que las tablas de deriva dan cerca de 0,1 % de la dosis, en metros. */
const ALCANCE_REFERENCIA = 30;
/** Condiciones supuestas para los ensayos de esas tablas. */
const REFERENCIA = { altura: 0.5, dvm: 250, viento: 15, deltaT: 4 };

/**
 * Diámetro de la gota que termina de evaporarse justo al llegar al cultivo.
 * Usa la caída de Stokes sin corregir, a propósito: la corrección para gotas
 * grandes es solo para el dibujo del corte lateral.
 */
export function diametroEvaporacion(altura: number, deltaT: number): number {
  const producto = altura * deltaT;
  if (!(producto > 0)) return 0;
  return Math.pow((EVAPORACION * producto) / (STOKES / 2), 0.25);
}

/**
 * Diámetro de la gota cuya velocidad de caída iguala el empuje vertical de la
 * turbulencia, κ · u*. La κ aparece dos veces a propósito: una en u* y otra en el empuje.
 */
export function diametroTurbulencia(viento: number): number {
  if (!(viento > 0)) return 0;
  const friccion = (KAPPA * (viento / 3.6)) / Math.log(10 / RUGOSIDAD);
  return Math.sqrt((KAPPA * friccion) / STOKES);
}

/** La gota tiene que vencer evaporación y turbulencia a la vez: se suman los cuadrados. */
export function diametroCritico(altura: number, deltaT: number, viento: number): number {
  return Math.hypot(diametroEvaporacion(altura, deltaT), diametroTurbulencia(viento));
}

function funcionError(x: number): number {
  // Abramowitz y Stegun 7.1.26, con error menor que 1,5e-7.
  const signo = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const polinomio =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return signo * (1 - polinomio * Math.exp(-a * a));
}

export function normalAcumulada(z: number): number {
  return 0.5 * (1 + funcionError(z / Math.SQRT2));
}

/** Parte del volumen del caldo que está en gotas menores que el diámetro crítico, de 0 a 1. */
export function fraccionEnAire(critico: number, dvm: number): number {
  if (!(critico > 0) || !(dvm > 0)) return 0;
  return normalAcumulada(Math.log(critico / dvm) / ANCHO);
}

const FRACCION_REFERENCIA = fraccionEnAire(
  diametroCritico(REFERENCIA.altura, REFERENCIA.deltaT, REFERENCIA.viento),
  REFERENCIA.dvm,
);

export interface Deriva {
  diametroEvaporacion: number;
  diametroTurbulencia: number;
  diametroCritico: number;
  /** De 0 a 1. */
  fraccionEnAire: number;
  /** Metros hasta donde llegaría una milésima de la dosis. Sin tope. */
  alcance: number;
}

/** Los valores intermedios no se redondean: solo se redondea al mostrar. */
export function calcularDeriva(altura: number, dvm: number, viento: number, deltaT: number): Deriva {
  const evaporacion = diametroEvaporacion(altura, deltaT);
  const turbulencia = diametroTurbulencia(viento);
  const critico = Math.hypot(evaporacion, turbulencia);
  const fraccion = fraccionEnAire(critico, dvm);
  return {
    diametroEvaporacion: evaporacion,
    diametroTurbulencia: turbulencia,
    diametroCritico: critico,
    fraccionEnAire: fraccion,
    alcance: (ALCANCE_REFERENCIA * fraccion) / FRACCION_REFERENCIA,
  };
}
