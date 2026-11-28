import { CARTEL, TITULO, textoDeDistancia } from "@/components/textos";
import { etiquetaDeHora, numero } from "@/lib/formato";
import { CLASES_GOTA, EQUIPOS, configuracionInicial } from "@/motor/equipos";
import type { HoraEnLote } from "@/motor/lote";
import type { Configuracion } from "@/motor/tipos";

interface Props {
  config: Configuracion;
  /** La hora elegida: muestra al instante el efecto de cada cambio. */
  hora: HoraEnLote | undefined;
  /** La hora sale de datos de ejemplo, no de un pronóstico. */
  deEjemplo: boolean;
  alCambiar: (config: Configuracion) => void;
  alCerrar: () => void;
}

const OPCION = "min-h-10 min-w-0 rounded-lg border px-1 text-[13px] leading-tight font-semibold";
const elegida = (si: boolean) =>
  si ? "border-primario bg-primario text-white" : "border-primario/30 text-primario";

function resumen(hora: HoraEnLote, aproximado: boolean): string {
  const { alcance } = hora.evaluacion;
  if (alcance === null) return "Sin zona: la deriva es difusa.";
  const alcanza = hora.alcanzados.length > 0 ? ` Alcanza: ${hora.alcanzados.map((p) => p.nombre).join(", ")}.` : "";
  return `Alcance: ${textoDeDistancia(alcance)}${aproximado ? " (aproximado)" : ""}.${alcanza}`;
}

/** Las palancas del aplicador: lo que puede cambiar él, además de esperar. */
export default function PanelEquipo({ config, hora, deEjemplo, alCambiar, alCerrar }: Props) {
  const perfil = EQUIPOS[config.equipo];

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Equipo y gota</h2>
        <button
          type="button"
          onClick={alCerrar}
          className="min-h-10 rounded-lg bg-primario px-5 text-sm font-semibold text-white active:bg-primario-oscuro"
        >
          Listo
        </button>
      </div>

      {hora && (
        <div className={`rounded-xl border-l-4 px-3 py-1.5 ${CARTEL[hora.color]}`}>
          <p className="text-xs font-medium text-texto-suave">
            {deEjemplo ? "Ejemplo · " : ""}
            {etiquetaDeHora(hora.evaluacion.clima.hora)} · {TITULO[hora.color]}
          </p>
          <p className="text-sm leading-snug font-semibold">{resumen(hora, perfil.aproximado)}</p>
        </div>
      )}

      <div>
        <p className="mb-1 text-xs font-semibold text-texto-suave">Equipo</p>
        <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-2">
          {Object.values(EQUIPOS).map((equipo) => (
            <button
              key={equipo.id}
              type="button"
              aria-pressed={equipo.id === config.equipo}
              onClick={() => alCambiar(configuracionInicial(equipo.id))}
              className={`${OPCION} ${elegida(equipo.id === config.equipo)}`}
            >
              {equipo.nombre}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="altura" className="flex items-baseline justify-between text-xs font-semibold text-texto-suave">
          <span>Altura de aspersión sobre el cultivo</span>
          <span className="text-sm text-texto">{numero(config.altura, 1)} m</span>
        </label>
        <input
          id="altura"
          type="range"
          min={perfil.alturaMinima}
          max={perfil.alturaMaxima}
          step={0.1}
          value={config.altura}
          onChange={(evento) => alCambiar({ ...config, altura: Number(evento.target.value) })}
          className="h-8 w-full accent-primario"
        />
      </div>

      <div>
        <p className="mb-1 text-xs font-semibold text-texto-suave">Tamaño de gota</p>
        <div className="grid grid-cols-3 gap-2">
          {CLASES_GOTA.map((clase) => (
            <button
              key={clase.id}
              type="button"
              aria-pressed={clase.dvm === config.dvm}
              onClick={() => alCambiar({ ...config, dvm: clase.dvm })}
              className={`${OPCION} ${elegida(clase.dvm === config.dvm)}`}
            >
              {clase.nombre}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
