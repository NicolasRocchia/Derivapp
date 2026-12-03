import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import PantallaAutonomia from "./PantallaAutonomia";
import PantallaCaldo from "./PantallaCaldo";
import PantallaCalibracion from "./PantallaCalibracion";
import PantallaConversor from "./PantallaConversor";
import PantallaCostos from "./PantallaCostos";
import type { Ruta } from "./ruta";

interface Herramienta {
  ruta: Ruta | null;
  nombre: string;
  descripcion: string;
  icono: ReactNode;
}

export const CATALOGO: Herramienta[] = [
  {
    ruta: null,
    nombre: "Deriva",
    descripcion: "Cuándo aplicar y hacia dónde va la deriva.",
    icono: (
      <>
        <path d="M8 3c3 3.8 4.5 6.3 4.5 8.8a4.5 4.5 0 0 1-9 0C3.5 9.3 5 6.8 8 3z" />
        <path d="M15 8h5M16 12h5M15 16h4" />
      </>
    ),
  },
  {
    ruta: "caldo",
    nombre: "Caldo",
    descripcion: "Cuánto poner de cada producto en el tanque.",
    icono: (
      <>
        <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3" />
        <path d="M7.5 15h9" />
      </>
    ),
  },
  {
    ruta: "calibracion",
    nombre: "Calibración",
    descripcion: "El caudal que necesitás y lo que aplicás de verdad.",
    icono: (
      <>
        <path d="M4 17a8 8 0 1 1 16 0" />
        <path d="M12 17l4-6" />
        <circle cx="12" cy="17" r="1.2" />
      </>
    ),
  },
  {
    ruta: "conversor",
    nombre: "Conversor de dosis",
    descripcion: "De concentración a dosis por hectárea, y al revés.",
    icono: <path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" />,
  },
  {
    ruta: "autonomia",
    nombre: "Autonomía del dron",
    descripcion: "Cuántos vuelos y cuánto tiempo pide un lote.",
    icono: (
      <>
        <rect x="3" y="8" width="16" height="9" rx="2" />
        <path d="M21.5 11v3M6.5 11v3M10 11v3" />
      </>
    ),
  },
  {
    ruta: "costos",
    nombre: "Costos y rentabilidad",
    descripcion: "Cuánto deja un trabajo según hectáreas y distancia.",
    icono: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />,
  },
];

function Icono({ children, className }: { children: ReactNode; className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const PANTALLAS: Record<Exclude<Ruta, "herramientas">, () => ReactNode> = {
  caldo: () => <PantallaCaldo />,
  calibracion: () => <PantallaCalibracion />,
  conversor: () => <PantallaConversor />,
  autonomia: () => <PantallaAutonomia />,
  costos: () => <PantallaCostos />,
};

interface Props {
  ruta: Ruta;
  alIr: (ruta: Ruta | null) => void;
  alVolver: (anterior: Ruta | null) => void;
}

export default function Herramientas({ ruta, alIr, alVolver }: Props) {
  const enMenu = ruta === "herramientas";
  const herramienta = CATALOGO.find((h) => h.ruta === ruta);
  const contenido = useRef<HTMLDivElement>(null);

  useEffect(() => {
    contenido.current?.scrollTo({ top: 0 });
  }, [ruta]);

  return (
    <div className="absolute inset-0 z-[3000] flex flex-col bg-fondo">
      <header className="flex items-center gap-1 bg-primario py-1.5 pr-4 pl-1 text-white">
        <button
          type="button"
          onClick={() => alVolver(enMenu ? null : "herramientas")}
          aria-label={enMenu ? "Volver a la deriva" : "Volver a las herramientas"}
          className="grid size-11 shrink-0 place-items-center rounded-full active:bg-white/15"
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </button>
        <h1 className="text-base leading-tight font-semibold">{enMenu ? "Herramientas" : herramienta?.nombre}</h1>
      </header>

      <div ref={contenido} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-xl px-3 py-4 pb-10">
          {enMenu ? (
            <>
              <ul className="space-y-2">
                {CATALOGO.map((h) => (
                  <li key={h.nombre}>
                    <button
                      type="button"
                      onClick={() => (h.ruta ? alIr(h.ruta) : alVolver(null))}
                      className="flex w-full items-center gap-3 rounded-xl bg-superficie p-3 text-left shadow-sm ring-1 ring-black/5 active:bg-fondo"
                    >
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primario/10 text-primario">
                        <Icono className="size-7">{h.icono}</Icono>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-base font-semibold">{h.nombre}</span>
                        <span className="block text-sm text-texto-suave">{h.descripcion}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-center text-sm">
                <a href="/privacidad/" className="font-medium text-primario underline underline-offset-2">
                  Política de privacidad
                </a>
              </p>
            </>
          ) : (
            PANTALLAS[ruta]()
          )}
        </div>
      </div>
    </div>
  );
}
