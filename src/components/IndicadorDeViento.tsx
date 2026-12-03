import { cardinal, numero } from "@/lib/formato";
import type { HoraEvaluada } from "@/motor/hora";

/**
 * Sobre el mapa: una flecha que apunta hacia donde va el aire, con el nombre del
 * viento y su velocidad. El mapa siempre tiene el norte arriba.
 */
export default function IndicadorDeViento({ hora }: { hora: HoraEvaluada }) {
  const { clima, semaforo, rumboDeriva } = hora;
  const velocidad = clima.viento === null ? "" : `${numero(clima.viento, clima.viento < 10 ? 1 : 0)} km/h`;

  let contenido;
  if (clima.viento === null) contenido = <span>Sin datos de viento</span>;
  else if (semaforo.calma) contenido = <span>Calma · {velocidad}</span>;
  else if (clima.direccion === null || rumboDeriva === null) contenido = <span>Sin dirección · {velocidad}</span>;
  else {
    contenido = (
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
          Viento {cardinal(clima.direccion)} · {velocidad}
        </span>
      </>
    );
  }

  return (
    <div className="absolute top-3 right-3 z-[1100] flex min-h-11 items-center gap-1.5 rounded-lg bg-superficie px-2.5 text-xs font-semibold shadow-md">
      {contenido}
    </div>
  );
}
