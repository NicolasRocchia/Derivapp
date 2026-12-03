import { CARTEL, TITULO, metrosDelLote, textoDeDistancia } from "@/components/textos";
import { etiquetaDeHora, numero } from "@/lib/formato";
import { CLASES_GOTA, EQUIPOS, configuracionInicial } from "@/motor/equipos";
import type { HoraEvaluada } from "@/motor/hora";
import type { Configuracion } from "@/motor/tipos";

interface Props {
  config: Configuracion;
  /** La hora elegida: muestra al instante el efecto de cada cambio. */
  hora: HoraEvaluada | undefined;
  /** La hora sale de datos de ejemplo, no de un pronóstico. */
  deEjemplo: boolean;
  alCambiar: (config: Configuracion) => void;
  alCerrar: () => void;
}

const OPCION = "min-h-10 min-w-0 rounded-lg border px-1 text-[13px] leading-tight font-semibold";
const elegida = (si: boolean) =>
  si ? "border-primario bg-primario text-white" : "border-primario/30 text-primario";

function resumen(hora: HoraEvaluada): string {
  const { alcance, alcanzados, sinZona } = hora;
  if (sinZona === "sin-datos") return "El pronóstico no trae datos para esta hora.";
  if (alcance === null) return "Sin zona: la deriva no tiene dirección.";
  const aproximado = alcance.aproximado ? " (aproximado)" : "";
  const primero = alcanzados[0];
  const alcanza = primero
    ? primero.distancia > 0
      ? ` Alcanza ${primero.punto.nombre}, a ${metrosDelLote(primero.distancia)} del lote.`
      : ` ${primero.punto.nombre} está dentro del lote.`
    : "";
  return `Alcance: ${textoDeDistancia(alcance.metros)}${aproximado}.${alcanza}`;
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
            {etiquetaDeHora(hora.clima.hora)} · {TITULO[hora.color]}
          </p>
          <p className="text-sm leading-snug font-semibold">{resumen(hora)}</p>
        </div>
      )}

      <div>
        <p className="mb-1 text-xs font-semibold text-texto-suave">Equipo</p>
        <div className="grid grid-cols-[1.4fr_1fr_1fr_1fr] gap-2">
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
          <span>{config.equipo === "avion" ? "Altura de vuelo sobre el cultivo" : "Altura de aspersión sobre el cultivo"}</span>
          <span className="text-sm text-texto">{numero(config.altura, 1)}&nbsp;m</span>
        </label>
        <input
          id="altura"
          type="range"
          min={perfil.alturaMinima}
          max={perfil.alturaMaxima}
          step={config.equipo === "dron" || config.equipo === "avion" ? 0.5 : 0.1}
          value={config.altura}
          onChange={(evento) => alCambiar({ ...config, altura: Number(evento.target.value) })}
          className="h-8 w-full accent-primario"
        />
        {config.equipo === "avion" && (
          <p className="text-xs text-texto-suave">
            En avión la altura no cambia el alcance estimado: solo mueve el dibujo de costado.
          </p>
        )}
      </div>

      <div>
        <p className="mb-1 text-xs font-semibold text-texto-suave">Tamaño de gota</p>
        <div className="grid grid-cols-5 gap-1.5">
          {CLASES_GOTA.map((clase) => (
            <button
              key={clase.id}
              type="button"
              aria-pressed={clase.id === config.gota}
              onClick={() => alCambiar({ ...config, gota: clase.id })}
              className={`${OPCION} ${elegida(clase.id === config.gota)}`}
            >
              {clase.nombre}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
