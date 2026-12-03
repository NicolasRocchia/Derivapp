import { rangoDeAltura } from "./alcance";
import type { ClaseGota, Configuracion, Equipo } from "./tipos";

export interface PerfilEquipo {
  id: Equipo;
  nombre: string;
  /** Altura de arranque y rango del control, en metros sobre el cultivo. */
  alturaInicial: number;
  alturaMinima: number;
  alturaMaxima: number;
  gotaInicial: ClaseGota;
  /** Dron y avión usan umbrales de viento y ráfagas más estrictos. */
  aereo: boolean;
  /** Ángulo de apertura de la zona, antes de la gota: el de la gota media multiplica por este factor. */
  factorDeApertura: number;
}

/** El avión no tiene rango en el modelo: su altura solo mueve el dibujo de costado. */
const ALTURA_DEL_AVION = { minima: 2, maxima: 6 };

function rangoDelControl(equipo: Equipo) {
  return rangoDeAltura(equipo) ?? ALTURA_DEL_AVION;
}

function perfil(
  id: Equipo,
  nombre: string,
  alturaInicial: number,
  gotaInicial: ClaseGota,
  aereo: boolean,
  factorDeApertura: number,
): PerfilEquipo {
  const rango = rangoDelControl(id);
  return { id, nombre, alturaInicial, alturaMinima: rango.minima, alturaMaxima: rango.maxima, gotaInicial, aereo, factorDeApertura };
}

// Alturas, gotas y apertura del perfil de cada equipo en AgroConnect.
export const EQUIPOS: Record<Equipo, PerfilEquipo> = {
  autopropulsado: perfil("autopropulsado", "Autopropulsado", 0.5, "media", false, 1),
  dron: perfil("dron", "Dron", 3, "fina", true, 2),
  avion: perfil("avion", "Avión", 3, "fina", true, 1.5),
  mochila: perfil("mochila", "Mochila", 0.3, "gruesa", false, 1.2),
};

export interface GotaDeClase {
  id: ClaseGota;
  nombre: string;
  /** DVM representativo de la clase, en micrones: solo para el dibujo de costado. */
  dvm: number;
  /** Apertura completa de la zona con equipo terrestre, en grados. */
  apertura: number;
}

export const CLASES_GOTA: GotaDeClase[] = [
  { id: "fina", nombre: "Fina", dvm: 170, apertura: 40 },
  { id: "media", nombre: "Media", dvm: 290, apertura: 30 },
  { id: "gruesa", nombre: "Gruesa", dvm: 370, apertura: 20 },
  { id: "muy-gruesa", nombre: "Muy gruesa", dvm: 450, apertura: 15 },
  { id: "extra-gruesa", nombre: "Extra gruesa", dvm: 580, apertura: 10 },
];

export function claseDeGota(gota: ClaseGota): GotaDeClase {
  return CLASES_GOTA.find((c) => c.id === gota)!;
}

/** Cuánto se abre la zona a cada lado del rumbo, en grados. Sale del equipo y la gota, no del viento. */
export function semiapertura(equipo: Equipo, gota: ClaseGota): number {
  const apertura = claseDeGota(gota).apertura * EQUIPOS[equipo].factorDeApertura;
  return Math.min(Math.max(apertura, 10), 180) / 2;
}

/** La gota siguiente, más gruesa. Null si ya es la más gruesa. */
export function gotaMasGruesa(gota: ClaseGota): ClaseGota | null {
  const i = CLASES_GOTA.findIndex((c) => c.id === gota);
  return CLASES_GOTA[i + 1]?.id ?? null;
}

/** La configuración con la que arranca cada equipo. */
export function configuracionInicial(equipo: Equipo): Configuracion {
  const p = EQUIPOS[equipo];
  return { equipo, altura: p.alturaInicial, gota: p.gotaInicial };
}
