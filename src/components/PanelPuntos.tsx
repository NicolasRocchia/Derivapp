import { TIPOS_DE_PUNTO, tipoDePunto } from "@/components/tiposDePunto";
import type { PuntoSensible, TipoPunto } from "@/motor/lote";

interface Props {
  puntos: PuntoSensible[];
  /** El tipo que se va a marcar con el próximo toque en el mapa. */
  tipoElegido: TipoPunto | null;
  nombre: string;
  alElegirTipo: (tipo: TipoPunto | null) => void;
  alCambiarNombre: (nombre: string) => void;
  alQuitar: (id: string) => void;
  alCerrar: () => void;
}

export function IconoDePunto({ tipo, className }: { tipo: TipoPunto; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true" className={className}>
      <path d={tipoDePunto(tipo).trazo} />
    </svg>
  );
}

export default function PanelPuntos(props: Props) {
  const { puntos, tipoElegido, nombre } = props;

  return (
    <div className="flex h-full flex-col gap-2.5">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Puntos sensibles</h2>
          <button
            type="button"
            onClick={props.alCerrar}
            className="min-h-10 rounded-lg bg-primario px-5 text-sm font-semibold text-white active:bg-primario-oscuro"
          >
            Listo
          </button>
        </div>
        <p className="text-sm text-texto-suave">
          {tipoElegido
            ? "Tocá el mapa en el borde que queda más cerca del lote."
            : "Elegí qué querés marcar y después tocá el mapa."}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {TIPOS_DE_PUNTO.map((tipo) => {
          const elegido = tipo.id === tipoElegido;
          return (
            <button
              key={tipo.id}
              type="button"
              aria-pressed={elegido}
              onClick={() => props.alElegirTipo(elegido ? null : tipo.id)}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-lg border text-xs font-semibold ${
                elegido ? "border-primario bg-primario text-white" : "border-primario/30 text-primario"
              }`}
            >
              <IconoDePunto tipo={tipo.id} className="size-5" />
              {tipo.nombre}
            </button>
          );
        })}
      </div>

      {tipoElegido && (
        <input
          type="text"
          value={nombre}
          onChange={(evento) => props.alCambiarNombre(evento.target.value)}
          placeholder={`Nombre, si querés. Si no: ${tipoDePunto(tipoElegido).porDefecto}`}
          aria-label="Nombre del punto"
          maxLength={60}
          className="min-h-11 rounded-lg border border-black/15 px-3 text-sm"
        />
      )}

      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {puntos.length === 0 && (
          <li className="text-sm text-texto-suave">
            Todavía no hay ninguno. Que el mapa no muestre nada no significa que no haya nada: marcá lo que
            conozcas.
          </li>
        )}
        {puntos.map((punto) => (
          <li key={punto.id} className="flex items-center gap-2 text-sm">
            <IconoDePunto tipo={punto.tipo} className="size-4 shrink-0 text-primario" />
            <span className="min-w-0 flex-1 truncate">{punto.nombre}</span>
            <button
              type="button"
              onClick={() => props.alQuitar(punto.id)}
              className="min-h-11 px-2 text-xs font-semibold text-no underline"
            >
              Quitar
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
