import { useSyncExternalStore } from "react";
import { registerSW } from "virtual:pwa-register";

/*
 * El service worker deja abrir la app sin conexión. Cuando hay una versión nueva no
 * se recarga sola: una recarga a mitad de marcar un lote haría perder las esquinas.
 * Se avisa, y el aplicador actualiza cuando le viene bien.
 */

let disponible = false;
const oyentes = new Set<() => void>();

// En desarrollo no hay service worker y esto no hace nada.
const aplicar = registerSW({
  immediate: true,
  onNeedRefresh() {
    disponible = true;
    for (const avisar of oyentes) avisar();
  },
});

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export function useVersionNueva(): { disponible: boolean; actualizar: () => void } {
  const hay = useSyncExternalStore(suscribir, () => disponible);
  return { disponible: hay, actualizar: () => void aplicar(true) };
}
