import type { Punto } from "./tipos";

export type TipoPunto = "escuela" | "casas" | "agua" | "otro";

export interface PuntoSensible extends Punto {
  id: string;
  tipo: TipoPunto;
  nombre: string;
}
