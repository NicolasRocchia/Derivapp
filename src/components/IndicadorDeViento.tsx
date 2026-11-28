import { cardinal, numero } from "@/lib/formato";
import type { HoraEnLote } from "@/motor/lote";

/**
 * Sobre el mapa: una flecha que apunta hacia donde va el aire, con el nombre del
 * viento y su velocidad. El mapa siempre tiene el norte arriba.
 */
export default function IndicadorDeViento({ hora }: { hora: HoraEnLote }) {
  const { clima, semaforo, rumboDeriva } = hora.evaluacion;
  const sinFlecha = semaforo.sinDatos || semaforo.calma;

  return (
    <div className="absolute top-3 right-3 z-[1100] flex min-h-11 items-center gap-1.5 rounded-lg bg-superficie px-2.5 text-xs font-semibold shadow-md">
      {sinFlecha ? (
        <span>{semaforo.sinDatos ? "Sin datos" : "Calma"}</span>
      ) : (
        <>
          <svg
            viewBox="0 0 24 24"
            className="size-5 text-primario"
            style={{ transform: `rotate(${rumboDeriva}deg)` }}
            aria-hidden="true"
          >
            <path d="M12 2 19 21 12 16.5 5 21z" fill="currentColor" />
          </svg>
          <span>
            Viento {cardinal(clima.direccion)} · {numero(clima.viento, clima.viento < 10 ? 1 : 0)} km/h
          </span>
        </>
      )}
    </div>
  );
}
