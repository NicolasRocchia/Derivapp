import { EVAPORACION, RUGOSIDAD, STOKES, calcularDeriva } from "./deriva";
import type { Configuracion } from "./tipos";

/*
 * El corte lateral: cómo cae cada gota vista de costado.
 * Es solo un dibujo y no alimenta los números del motor de deriva.
 */

const DENSIDAD_DEL_AIRE = 1.2; // kg/m³
const VISCOSIDAD_DEL_AIRE = 1.81e-5; // Pa·s
/** Paso de la simulación, en segundos. */
const PASO = 0.02;
const TIEMPO_MAXIMO = 120;

/** Viento a la altura z, en las mismas unidades que el viento a 10 m. Por debajo de 0,1 m se usa 0,1 m. */
export function vientoEnAltura(viento: number, z: number): number {
  return (viento * Math.log(Math.max(z, 0.1) / RUGOSIDAD)) / Math.log(10 / RUGOSIDAD);
}

/**
 * Velocidad de caída en m/s, con la corrección para gotas grandes, donde Stokes ya no vale.
 * El diámetro va en micrones. Se parte de Stokes y se repite la fórmula 20 veces.
 */
export function velocidadDeCaida(diametro: number): number {
  const stokes = STOKES * diametro * diametro;
  let velocidad = stokes;
  for (let i = 0; i < 20; i++) {
    const reynolds = (DENSIDAD_DEL_AIRE * velocidad * diametro * 1e-6) / VISCOSIDAD_DEL_AIRE;
    velocidad = stokes / (1 + 0.15 * Math.pow(reynolds, 0.687));
  }
  return velocidad;
}

/** Un punto del recorrido: metros desde el borde, metros de altura y diámetro en micrones. */
export interface PuntoDeCorte {
  x: number;
  z: number;
  d: number;
}

export interface Gota {
  /** Diámetro con el que sale, en micrones. */
  diametro: number;
  cae: boolean;
  /** Dónde cae, en metros desde el borde del lote. Null si se va con el viento. */
  distancia: number | null;
  /** Segundos que tarda en caer. Null si no cae. */
  tiempo: number | null;
  /** Por dónde pasa. Vacío en las gotas que no caen por ser menores que el diámetro crítico. */
  recorrido: PuntoDeCorte[];
}

/**
 * Sigue una gota desde la altura de aspersión. Las más chicas que el diámetro crítico
 * no caen: se van con el viento. Las demás avanzan con el viento de su altura, bajan
 * a su velocidad de caída y se achican por evaporación.
 */
export function simularGota(
  diametro: number,
  altura: number,
  viento: number,
  deltaT: number,
  critico: number,
): Gota {
  const noCae: Gota = { diametro, cae: false, distancia: null, tiempo: null, recorrido: [] };
  if (diametro < critico || !(altura > 0)) return noCae;

  let x = 0;
  let z = altura;
  let d2 = diametro * diametro;
  let pasos = 0;
  const recorrido: PuntoDeCorte[] = [{ x, z, d: diametro }];

  while (pasos * PASO < TIEMPO_MAXIMO) {
    const d = Math.sqrt(d2);
    x += (vientoEnAltura(viento, z) / 3.6) * PASO;
    z -= velocidadDeCaida(d) * PASO;
    d2 -= EVAPORACION * Math.max(deltaT, 0) * PASO;
    pasos++;

    if (z <= 0) {
      recorrido.push({ x, z: 0, d });
      return { diametro, cae: true, distancia: x, tiempo: pasos * PASO, recorrido };
    }
    // Se evaporó antes de llegar: tampoco cae, pero se dibuja hasta donde llegó.
    if (d2 <= 0) return { ...noCae, recorrido };
    if (pasos % 4 === 0) recorrido.push({ x, z, d: Math.sqrt(d2) });
  }
  return { ...noCae, recorrido };
}

export interface Corte {
  /** Diámetro crítico de esta hora y esta configuración, en micrones. */
  critico: number;
  /** De la gota más grande a la más chica. */
  gotas: Gota[];
}

/**
 * Las cinco gotas que se dibujan: de 2, 1 y 0,45 veces el DVM, y de 0,9 y 0,6 veces
 * el diámetro crítico. Las dos últimas muestran lo que no llega.
 */
export function corteLateral(config: Configuracion, viento: number, deltaT: number): Corte {
  const critico = calcularDeriva(config.altura, config.dvm, viento, deltaT).diametroCritico;
  const diametros = [2 * config.dvm, config.dvm, 0.45 * config.dvm, 0.9 * critico, 0.6 * critico]
    .filter((d) => d > 0)
    .sort((a, b) => b - a);
  return {
    critico,
    gotas: diametros.map((d) => simularGota(d, config.altura, viento, deltaT, critico)),
  };
}
