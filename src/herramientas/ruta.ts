import { useCallback, useEffect, useState } from "react";

export const RUTAS = ["herramientas", "caldo", "calibracion", "conversor", "autonomia", "costos"] as const;
export type Ruta = (typeof RUTAS)[number];

const rutaDe = (hash: string): Ruta | null => {
  const nombre = hash.replace(/^#/, "");
  return (RUTAS as readonly string[]).includes(nombre) ? (nombre as Ruta) : null;
};

const direccion = (ruta: Ruta | null) => (ruta ? `#${ruta}` : window.location.pathname + window.location.search);

// Cada pantalla es una entrada del historial, así el botón Atrás del teléfono vuelve a la anterior
// en lugar de cerrar la app.
export function useRuta() {
  const [ruta, setRuta] = useState<Ruta | null>(() => rutaDe(window.location.hash));

  useEffect(() => {
    const alNavegar = () => setRuta(rutaDe(window.location.hash));
    window.addEventListener("popstate", alNavegar);
    window.addEventListener("hashchange", alNavegar);
    return () => {
      window.removeEventListener("popstate", alNavegar);
      window.removeEventListener("hashchange", alNavegar);
    };
  }, []);

  const ir = useCallback((nueva: Ruta | null) => {
    window.history.pushState({ desdeLaApp: true }, "", direccion(nueva));
    setRuta(nueva);
  }, []);

  // Si se entró directo a una herramienta no hay a dónde volver en el historial: se reemplaza la entrada.
  const volver = useCallback((anterior: Ruta | null) => {
    if ((window.history.state as { desdeLaApp?: boolean } | null)?.desdeLaApp) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, "", direccion(anterior));
    setRuta(anterior);
  }, []);

  return { ruta, ir, volver };
}
