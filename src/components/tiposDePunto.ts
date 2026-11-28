import type { TipoPunto } from "@/motor/lote";

interface TipoDePunto {
  id: TipoPunto;
  nombre: string;
  /** Nombre que toma el punto si el aplicador no escribe uno. */
  porDefecto: string;
  /** Dibujo del ícono, para un viewBox de 24 por 24. */
  trazo: string;
}

export const TIPOS_DE_PUNTO: TipoDePunto[] = [
  {
    id: "escuela",
    nombre: "Escuela",
    porDefecto: "Escuela",
    trazo: "M4 21V10l8-5 8 5v11h-6v-6h-4v6z M12 5V2h5l-1.5 1.5L17 5z",
  },
  {
    id: "casas",
    nombre: "Casas",
    porDefecto: "Casas",
    trazo: "M3 12 12 4l9 8h-2.5v8h-4.5v-5h-4v5H5.5v-8z",
  },
  {
    id: "agua",
    nombre: "Agua",
    porDefecto: "Curso de agua",
    trazo: "M12 3c4 5 6.5 8.5 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11.5 8 8 12 3z",
  },
  {
    id: "otro",
    nombre: "Otro",
    porDefecto: "Punto sensible",
    trazo: "M12 2 22 20H2z M11 9h2v6h-2z M11 16.5h2v2h-2z",
  },
];

export function tipoDePunto(id: TipoPunto): TipoDePunto {
  return TIPOS_DE_PUNTO.find((t) => t.id === id)!;
}

/** El ícono como texto SVG: Leaflet arma sus marcadores con HTML, no con componentes. */
export function iconoComoTexto(id: TipoPunto): string {
  return `<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${tipoDePunto(id).trazo}"/></svg>`;
}
