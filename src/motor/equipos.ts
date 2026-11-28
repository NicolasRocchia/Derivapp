import { calcularDeriva } from "./deriva";
import type { ClaseGota, Configuracion, Equipo } from "./tipos";

export interface PerfilEquipo {
  id: Equipo;
  nombre: string;
  /** Altura de arranque y rango, en metros sobre el cultivo. */
  alturaInicial: number;
  alturaMinima: number;
  alturaMaxima: number;
  gotaInicial: ClaseGota;
  /** Dron y avión usan umbrales de viento y ráfagas más estrictos. */
  aereo: boolean;
  /** El motor no calcula el aire que mueve el equipo: el alcance es aproximado. */
  aproximado: boolean;
}

// Primera versión de los valores de arranque, a confirmar con aplicadores.
export const EQUIPOS: Record<Equipo, PerfilEquipo> = {
  autopropulsado: {
    id: "autopropulsado",
    nombre: "Autopropulsado",
    alturaInicial: 0.5,
    alturaMinima: 0.3,
    alturaMaxima: 1.5,
    gotaInicial: "media",
    aereo: false,
    aproximado: false,
  },
  dron: {
    id: "dron",
    nombre: "Dron",
    alturaInicial: 2.5,
    alturaMinima: 1.5,
    alturaMaxima: 5,
    gotaInicial: "fina",
    aereo: true,
    aproximado: true,
  },
  avion: {
    id: "avion",
    nombre: "Avión",
    alturaInicial: 3,
    alturaMinima: 2,
    alturaMaxima: 6,
    gotaInicial: "media",
    aereo: true,
    aproximado: true,
  },
};

export interface GotaDeClase {
  id: ClaseGota;
  nombre: string;
  /** DVM representativo de la clase, en micrones. */
  dvm: number;
}

export const CLASES_GOTA: GotaDeClase[] = [
  { id: "muy-fina", nombre: "Muy fina", dvm: 85 },
  { id: "fina", nombre: "Fina", dvm: 170 },
  { id: "media", nombre: "Media", dvm: 290 },
  { id: "gruesa", nombre: "Gruesa", dvm: 370 },
  { id: "muy-gruesa", nombre: "Muy gruesa", dvm: 450 },
  { id: "extra-gruesa", nombre: "Extra gruesa", dvm: 580 },
];

export function dvmDeClase(clase: ClaseGota): number {
  return CLASES_GOTA.find((c) => c.id === clase)!.dvm;
}

/** La configuración con la que arranca cada equipo. */
export function configuracionInicial(equipo: Equipo): Configuracion {
  const perfil = EQUIPOS[equipo];
  return { equipo, altura: perfil.alturaInicial, dvm: dvmDeClase(perfil.gotaInicial) };
}

/** Los rotores del dron bajan la gota: el mínimo del rango supone que sale a esta altura. */
const ALTURA_EFECTIVA_DRON = 0.5;
/** El motor se queda corto con el avión. Factor tomado de AgroConnect, sin fuente verificada. */
const FACTOR_AVION = 5;
/** Tope de lo que se dibuja, en metros. */
const ALCANCE_MAXIMO = 2000;

/** Alcance que se muestra, en metros. Mínimo y máximo coinciden, salvo en dron. */
export interface Alcance {
  minimo: number;
  maximo: number;
}

export function alcanceMostrado(config: Configuracion, viento: number, deltaT: number): Alcance {
  const tope = (metros: number) => Math.min(metros, ALCANCE_MAXIMO);
  const real = calcularDeriva(config.altura, config.dvm, viento, deltaT).alcance;

  if (config.equipo === "dron") {
    const conRotores = calcularDeriva(
      Math.min(ALTURA_EFECTIVA_DRON, config.altura),
      config.dvm,
      viento,
      deltaT,
    ).alcance;
    return { minimo: tope(conRotores), maximo: tope(real) };
  }
  if (config.equipo === "avion") {
    const conFactor = tope(real * FACTOR_AVION);
    return { minimo: conFactor, maximo: conFactor };
  }
  return { minimo: tope(real), maximo: tope(real) };
}
