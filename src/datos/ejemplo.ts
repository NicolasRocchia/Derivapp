import type { PuntoSensible } from "@/motor/lote";
import type { Punto } from "@/motor/tipos";

/**
 * Un lote de ejemplo sobre un campo del borde norte de Zavalla, de unas 15 hectáreas.
 * Con viento norte la deriva va hacia las primeras casas, que quedan a unos 60 m.
 */
export const LOTE_DE_EJEMPLO: Punto[] = [
  { lat: -33.01223, lon: -60.88276 },
  { lat: -33.01223, lon: -60.87209 },
  { lat: -33.01361, lon: -60.87209 },
  { lat: -33.01361, lon: -60.88276 },
];

/**
 * Lo sensible alrededor de ese lote. Las escuelas, el SAMCo, la Facultad y el arroyo
 * salen de OpenStreetMap (© sus colaboradores). Las casas se marcaron sobre la imagen.
 */
export const PUNTOS_DE_EJEMPLO: PuntoSensible[] = [
  { id: "casas-norte", tipo: "casas", nombre: "Casas del borde norte", lat: -33.01417, lon: -60.8776 },
  { id: "escuela-224", tipo: "escuela", nombre: "Escuela 224 Domingo F. Sarmiento", lat: -33.01651, lon: -60.87826 },
  { id: "samco", tipo: "otro", nombre: "SAMCo Zavalla", lat: -33.0206, lon: -60.87564 },
  { id: "escuela-8167", tipo: "escuela", nombre: "Escuela 8167 Secundario de Zavalla", lat: -33.02195, lon: -60.87818 },
  { id: "escuela-6371", tipo: "escuela", nombre: "Escuela 6371 Joaquina V. de Soage", lat: -33.02481, lon: -60.88606 },
  { id: "agrarias", tipo: "escuela", nombre: "Facultad de Ciencias Agrarias (UNR)", lat: -33.02653, lon: -60.88793 },
  { id: "arroyo-luduena", tipo: "agua", nombre: "Arroyo Ludueña", lat: -32.99601, lon: -60.88366 },
];
