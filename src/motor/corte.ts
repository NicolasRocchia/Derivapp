import { diametroCritico, rangoDeAltura } from "./alcance";
import { gotaMasGruesa } from "./equipos";
import type { Configuracion } from "./tipos";

/*
 * El corte lateral: cómo cae cada gota vista de costado. Es un dibujo: no cambia el alcance
 * ni la zona, que salen del motor. Diámetros en micrones, alturas en metros, viento en km/h a 10 m.
 */

const RUGOSIDAD = 0.03;
const STOKES = 3.0e-5;
const EVAPORACION = 80;
const DENSIDAD_DEL_AIRE = 1.2;
const VISCOSIDAD_DEL_AIRE = 1.81e-5;
const PASO = 0.02;
const TIEMPO_MAXIMO = 120;
const ANCHO_DEL_ESPECTRO = 0.62;
const CRITICO_MINIMO = 20;

export function vientoEnAltura(viento: number, z: number): number {
  return (viento * Math.log(Math.max(z, 0.1) / RUGOSIDAD)) / Math.log(10 / RUGOSIDAD);
}

/** Parte de Stokes y corrige por arrastre: en gotas grandes Stokes da de más. */
export function velocidadDeCaida(diametro: number): number {
  const stokes = STOKES * diametro * diametro;
  let velocidad = stokes;
  for (let i = 0; i < 20; i++) {
    const reynolds = (DENSIDAD_DEL_AIRE * velocidad * diametro * 1e-6) / VISCOSIDAD_DEL_AIRE;
    velocidad = stokes / (1 + 0.15 * Math.pow(reynolds, 0.687));
  }
  return velocidad;
}

export interface PuntoDeCorte {
  x: number;
  z: number;
}

export interface Gota {
  diametro: number;
  cae: boolean;
  /** Dónde cae, en metros desde el borde del lote. Null si no cae. */
  distancia: number | null;
  tiempo: number | null;
  recorrido: PuntoDeCorte[];
}

export function simularGota(diametro: number, altura: number, viento: number, deltaT: number, critico: number): Gota {
  const noCae: Gota = { diametro, cae: false, distancia: null, tiempo: null, recorrido: [] };
  if (diametro < critico || !(altura > 0)) return noCae;

  let x = 0;
  let z = altura;
  let d2 = diametro * diametro;
  let pasos = 0;
  const recorrido: PuntoDeCorte[] = [{ x, z }];
  while (pasos * PASO < TIEMPO_MAXIMO) {
    const d = Math.sqrt(d2);
    x += (vientoEnAltura(viento, z) / 3.6) * PASO;
    z -= velocidadDeCaida(d) * PASO;
    d2 -= EVAPORACION * Math.max(deltaT, 0) * PASO;
    pasos++;

    if (z <= 0) {
      recorrido.push({ x, z: 0 });
      return { diametro, cae: true, distancia: x, tiempo: pasos * PASO, recorrido };
    }
    if (d2 <= 0) break;
    if (pasos % 4 === 0) recorrido.push({ x, z });
  }
  return { ...noCae, recorrido };
}

// Acklam, con error relativo menor que 1,2e-9.
export function normalInversa(p: number): number {
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const bajo = 0.02425;

  if (p < bajo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - bajo) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const centrado = p - 0.5;
  const r = centrado * centrado;
  return (
    ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * centrado) /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  );
}

/**
 * Reparte el caldo en gotas de igual volumen. El espectro se centra para que la parte bajo el
 * diámetro crítico sea justo la fracción que no llega: la nube muestra la misma proporción que el
 * número. Por eso sus diámetros no son el espectro real de la boquilla.
 */
export function nube(altura: number, viento: number, deltaT: number, fraccionPerdida: number, cantidad = 50): Gota[] {
  const critico = Math.max(diametroCritico(altura, viento, deltaT), CRITICO_MINIMO);
  const mediana = critico / Math.exp(ANCHO_DEL_ESPECTRO * normalInversa(Math.min(Math.max(fraccionPerdida, 1e-4), 0.999)));

  const gotas: Gota[] = [];
  for (let i = cantidad - 1; i >= 0; i--) {
    const parte = (i + 0.5) / cantidad;
    let diametro = mediana * Math.exp(ANCHO_DEL_ESPECTRO * normalInversa(parte));
    if (parte < fraccionPerdida) {
      gotas.push({ diametro, cae: false, distancia: null, tiempo: null, recorrido: [] });
      continue;
    }
    let gota = simularGota(diametro, altura, viento, deltaT, 0);
    for (let intento = 0; intento < 8 && !gota.cae; intento++) {
      diametro *= 1.15;
      gota = simularGota(diametro, altura, viento, deltaT, 0);
    }
    gotas.push(gota);
  }
  return gotas;
}

export interface Alternativa {
  etiqueta: string;
  config: Configuracion;
}

/** Hasta dos cambios que achican la deriva: la gota siguiente, más gruesa, y bajar la altura. */
export function alternativas(config: Configuracion): Alternativa[] {
  const resultado: Alternativa[] = [];
  const gruesa = gotaMasGruesa(config.gota);
  if (gruesa) {
    resultado.push({ etiqueta: `Con gota ${NOMBRE_DE_GOTA[gruesa]}`, config: { ...config, gota: gruesa } });
  }
  const rango = rangoDeAltura(config.equipo);
  if (rango) {
    const actual = Math.min(Math.max(config.altura, rango.minima), rango.maxima);
    const paso = config.equipo === "dron" ? 1 : 0.2;
    const menor = Math.max(rango.minima, Math.round((actual - paso) * 100) / 100);
    if (menor < actual - 1e-9) {
      const texto = menor.toLocaleString("es-AR", { maximumFractionDigits: 2 });
      resultado.push({ etiqueta: `Bajando a ${texto} m`, config: { ...config, altura: menor } });
    }
  }
  return resultado;
}

const NOMBRE_DE_GOTA = {
  fina: "fina",
  media: "media",
  gruesa: "gruesa",
  "muy-gruesa": "muy gruesa",
  "extra-gruesa": "extra gruesa",
} as const;
