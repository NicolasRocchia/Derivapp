import type { ReactNode } from "react";
import Tira from "@/components/Tira";
import {
  AVISO_DE_ORDENANZA,
  CARTEL,
  FONDO,
  TITULO,
  causasDe,
  descargo,
  filasDe,
  litros,
  textoDeAlcance,
  textoDeConfiguracion,
  textoDeVentana,
  titularDe,
} from "@/components/textos";
import { cardinal, etiquetaDeHora, numero } from "@/lib/formato";
import type { HoraEvaluada } from "@/motor/hora";
import type { Configuracion } from "@/motor/tipos";
import type { Ventana } from "@/motor/ventana";

export type Estado = "inicio" | "marcando" | "cargando" | "error" | "listo" | "puntos" | "equipo";

/**
 * Por qué no se pudo traer el pronóstico. "saturado" es que Open-Meteo rechazó la red
 * por exceso de consultas: se dice aparte porque revisar la conexión no lo arregla.
 */
export type Falla = "conexion" | "saturado";

interface Props {
  estado: Estado;
  /** Cuántas esquinas lleva marcadas el lote en curso. */
  esquinas: number;
  horas: HoraEvaluada[];
  indice: number;
  ventana: Ventana | null;
  config: Configuracion;
  cantidadDePuntos: number;
  /** El pronóstico puede ser de la ubicación del aplicador, todavía sin lote. */
  hayLote: boolean;
  /** De cuándo es el pronóstico que se ve, ya escrito: "de las 12:31". */
  horaDelPronostico: string;
  /** Por qué falló el último pedido. Si igual hay pronóstico a la vista, es el guardado. */
  falla: Falla | null;
  /** Lo que se ve son datos de ejemplo, no un pronóstico: pasa solo en el lote de ejemplo. */
  deEjemplo: boolean;
  /** El pronóstico tiene más de 3 horas: se muestra con aviso y sin horas verdes. */
  pronosticoViejo: boolean;
  actualizando: boolean;
  alActualizar: () => void;
  alIrAMiUbicacion: () => void;
  alCambiarHora: (indice: number) => void;
  alMarcar: () => void;
  alDeshacer: () => void;
  alConfirmar: () => void;
  alCancelar: () => void;
  alVerEjemplo: () => void;
  alReintentar: () => void;
  alAbrirPuntos: () => void;
  alAbrirEquipo: () => void;
  /** El contenido de los modos "puntos" y "equipo". */
  children?: ReactNode;
}

const BOTON = "min-h-11 rounded-lg px-4 text-sm font-semibold";
const BOTON_PRINCIPAL = `${BOTON} bg-primario text-white active:bg-primario-oscuro disabled:opacity-40`;
const BOTON_SECUNDARIO = `${BOTON} border border-primario/30 text-primario active:bg-primario/10`;

interface PropsDeDetalle {
  hora: HoraEvaluada;
  config: Configuracion;
  hayPuntos: boolean;
  horaDelPronostico: string;
  falla: Falla | null;
  deEjemplo: boolean;
  pronosticoViejo: boolean;
}

type PropsDeNota = Omit<PropsDeDetalle, "hora" | "config" | "hayPuntos">;

const SIN_SERVICIO: Record<Falla, string> = {
  conexion: "Sin conexión",
  saturado: "Open-Meteo no acepta más consultas desde esta red por ahora",
};

const SIN_PRONOSTICO: Record<Falla, string> = {
  conexion: "No hay conexión para traerlo.",
  saturado: "Open-Meteo no acepta más consultas desde esta red por ahora.",
};

/**
 * De cuándo es el pronóstico. Si son datos de ejemplo, si es viejo o si no se pudo
 * actualizar, se dice bien a la vista.
 */
function NotaDelPronostico({ horaDelPronostico, falla, deEjemplo, pronosticoViejo }: PropsDeNota) {
  if (deEjemplo) {
    return (
      <p className="text-xs font-semibold text-precaucion">
        Datos de ejemplo, no el pronóstico de hoy. {falla ? SIN_PRONOSTICO[falla] : "Modo de demostración."}
      </p>
    );
  }
  if (pronosticoViejo) {
    return (
      <p className="text-xs font-semibold text-precaucion">
        Pronóstico viejo, {horaDelPronostico}. Con datos de más de 3 horas ninguna hora se muestra en verde.
      </p>
    );
  }
  if (falla) {
    return (
      <p className="text-xs font-semibold text-precaucion">
        {SIN_SERVICIO[falla]}: se muestra el pronóstico {horaDelPronostico}.
      </p>
    );
  }
  return <p className="text-xs text-texto-suave">Pronóstico de Open-Meteo, {horaDelPronostico}.</p>;
}

function textoDelViento(hora: HoraEvaluada): string | null {
  const { viento, direccion } = hora.clima;
  if (viento === null || hora.semaforo.calma) return null;
  const velocidad = `${numero(viento, viento < 10 ? 1 : 0)} km/h`;
  return direccion === null || hora.rumboDeriva === null
    ? `Viento de ${velocidad}, sin dato de dirección.`
    : `Viento del ${cardinal(direccion)} a ${velocidad}. La deriva va hacia el ${cardinal(hora.rumboDeriva)}.`;
}

function Detalle({ hora, config, hayPuntos, ...nota }: PropsDeDetalle) {
  // Una advertencia sobre el pronóstico va arriba de todo, para que no quede escondida
  // debajo del detalle. La nota común, que solo dice de dónde sale el dato, va al final.
  const conAdvertencia = nota.deEjemplo || nota.pronosticoViejo || nota.falla !== null;
  const viento = textoDelViento(hora);
  const filas = filasDe(hora);

  return (
    <div className="space-y-1.5 text-sm">
      {conAdvertencia && <NotaDelPronostico {...nota} />}
      <p className="font-semibold">{titularDe(hora, hayPuntos)}</p>
      {viento && <p>{viento}</p>}

      <ul className="space-y-1">
        {filas.map((fila, i) => (
          <li key={i} className={`flex gap-2 ${fila.nivel === "ok" ? "" : "font-medium"}`}>
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${FONDO[fila.nivel]}`} />
            <span>{fila.texto}</span>
          </li>
        ))}
      </ul>

      {hora.sinZona !== "sin-datos" && <p className="text-texto-suave">{textoDeAlcance(hora)}</p>}
      {hora.fraccionPerdida !== null && (
        <p className="text-texto-suave">De cada 100 L de caldo, {litros(hora.fraccionPerdida)}&nbsp;L no llegan al cultivo.</p>
      )}

      {hayPuntos && (hora.color === "ok" || hora.color === "precaucion") && (
        <p className="rounded-lg bg-precaucion/10 px-2 py-1.5 text-xs font-medium">{AVISO_DE_ORDENANZA}</p>
      )}

      {!conAdvertencia && <NotaDelPronostico {...nota} />}
      <p className="text-xs text-texto-suave">{descargo(config)}</p>
    </div>
  );
}

export default function Panel(props: Props) {
  const { estado, esquinas, horas, indice, ventana, config } = props;
  const hora = horas[indice];
  const franja = textoDeVentana(ventana, horas);
  const conPronostico = estado === "listo" || estado === "puntos" || estado === "equipo";

  return (
    // Con el pronóstico a la vista el alto queda fijo: si cambiara con el texto de cada
    // hora o al abrir las palancas, el mapa saltaría.
    <section
      className={`overflow-y-auto border-t border-black/10 bg-superficie px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] ${
        conPronostico ? "h-[50dvh]" : "max-h-[58dvh]"
      }`}
    >
      {estado === "inicio" && (
        <div className="space-y-3">
          <div>
            <h2 className="text-base font-semibold">Marcá tu lote</h2>
            <p className="text-sm text-texto-suave">
              Tocá las esquinas en el mapa y vas a ver cuándo conviene aplicar y hacia dónde va la deriva.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BOTON_PRINCIPAL} onClick={props.alMarcar}>
              Marcar mi lote
            </button>
            <button type="button" className={BOTON_SECUNDARIO} onClick={props.alIrAMiUbicacion}>
              Ir a mi ubicación
            </button>
          </div>
          <button type="button" className="min-h-9 text-sm font-semibold text-primario underline" onClick={props.alVerEjemplo}>
            Ver un ejemplo en Zavalla
          </button>
        </div>
      )}

      {estado === "marcando" && (
        <div className="space-y-3">
          <div>
            <h2 className="text-base font-semibold">Tocá las esquinas del lote</h2>
            <p className="text-sm text-texto-suave">
              {esquinas === 0
                ? "Una por una, siguiendo el borde."
                : esquinas < 3
                  ? `Van ${esquinas}. Hacen falta al menos 3.`
                  : `Van ${esquinas}. Cuando esté completo, tocá Listo.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BOTON_PRINCIPAL} onClick={props.alConfirmar} disabled={esquinas < 3}>
              Listo
            </button>
            <button type="button" className={BOTON_SECUNDARIO} onClick={props.alDeshacer} disabled={esquinas === 0}>
              Deshacer
            </button>
            <button type="button" className={BOTON_SECUNDARIO} onClick={props.alCancelar}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {estado === "cargando" && <p className="py-2 text-sm text-texto-suave">Buscando el pronóstico del lote…</p>}

      {estado === "error" && (
        <div className="space-y-3">
          <p className="text-sm">
            {props.falla === "saturado"
              ? "Open-Meteo, el servicio del pronóstico, no acepta más consultas desde esta red por ahora. Suele pasar en un WiFi que comparte mucha gente. Probá con los datos del teléfono o en un rato."
              : "No se pudo traer el pronóstico. Revisá la conexión y probá de nuevo."}
          </p>
          <button type="button" className={BOTON_PRINCIPAL} onClick={props.alReintentar}>
            Reintentar
          </button>
        </div>
      )}

      {(estado === "puntos" || estado === "equipo") && props.children}

      {estado === "listo" && hora && (
        // Tres franjas: arriba el cartel y la tira, abajo los botones, y en el medio el
        // detalle, que es lo único que se desplaza cuando una hora trae muchos avisos.
        <div className="flex h-full flex-col gap-2.5">
          <div className={`rounded-xl border-l-4 px-3 py-2 ${CARTEL[hora.color]}`}>
            <p className="text-xs font-medium text-texto-suave">
              {props.deEjemplo && (
                // Bien visible en cada hora: lo que sigue no es el pronóstico de hoy.
                <span className="mr-1 rounded bg-texto px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
                  Ejemplo
                </span>
              )}
              {props.deEjemplo ? " " : indice === 0 ? "Ahora · " : ""}
              {etiquetaDeHora(hora.clima.hora)}
            </p>
            <p className="text-lg leading-tight font-semibold">{TITULO[hora.color]}</p>
            {/* El porqué va en el cartel: la lista de abajo puede quedar tapada en un teléfono chico. */}
            {causasDe(hora) && <p className="mt-0.5 text-xs leading-snug font-medium text-texto">Por: {causasDe(hora)}</p>}
          </div>

          <div>
            <button
              type="button"
              className="block w-full text-left text-sm font-medium text-primario underline-offset-2 enabled:underline disabled:text-texto-suave"
              disabled={!ventana}
              onClick={() => ventana && props.alCambiarHora(ventana.desde)}
            >
              {franja.titulo}
            </button>
            {franja.detalle && <p className="text-xs leading-snug text-texto-suave">{franja.detalle}</p>}
          </div>

          <Tira horas={horas} indice={indice} ventana={ventana} alCambiar={props.alCambiarHora} />

          <div className="min-h-0 flex-1 overflow-y-auto">
            <Detalle
              hora={hora}
              config={config}
              hayPuntos={props.hayLote && props.cantidadDePuntos > 0}
              horaDelPronostico={props.horaDelPronostico}
              falla={props.falla}
              deEjemplo={props.deEjemplo}
              pronosticoViejo={props.pronosticoViejo}
            />
          </div>

          <div className="space-y-1 border-t border-black/10 pt-2">
            <button
              type="button"
              onClick={props.alAbrirEquipo}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg bg-fondo px-3 text-left text-sm active:bg-primario/10"
            >
              <span>{textoDeConfiguracion(config)}</span>
              <span className="shrink-0 font-semibold text-primario">Cambiar</span>
            </button>
            <div className="flex items-center justify-between text-xs font-semibold text-primario">
              <button type="button" className="min-h-11 underline" onClick={props.alAbrirPuntos}>
                Puntos sensibles ({props.cantidadDePuntos})
              </button>
              <button
                type="button"
                className="min-h-11 underline disabled:text-texto-suave disabled:no-underline"
                onClick={props.alActualizar}
                disabled={props.actualizando}
              >
                {props.actualizando ? "Actualizando…" : "Actualizar"}
              </button>
              <button type="button" className="min-h-11 underline" onClick={props.alMarcar}>
                {props.hayLote ? "Cambiar lote" : "Marcar lote"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
