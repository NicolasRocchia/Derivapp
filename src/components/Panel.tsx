import Tira from "@/components/Tira";
import { cardinal, etiquetaDeBloque, etiquetaDeHora, numero } from "@/lib/formato";
import { CLASES_GOTA, EQUIPOS } from "@/motor/equipos";
import type { HoraEnLote } from "@/motor/lote";
import type { Configuracion, Nivel } from "@/motor/tipos";
import type { Ventana } from "@/motor/ventana";

export type Estado = "inicio" | "marcando" | "cargando" | "error" | "listo";

interface Props {
  estado: Estado;
  /** Cuántas esquinas lleva marcadas el lote en curso. */
  esquinas: number;
  horas: HoraEnLote[];
  indice: number;
  ventana: Ventana | null;
  config: Configuracion;
  alCambiarHora: (indice: number) => void;
  alMarcar: () => void;
  alDeshacer: () => void;
  alConfirmar: () => void;
  alCancelar: () => void;
  alVerEjemplo: () => void;
  alReintentar: () => void;
}

const TITULO: Record<Nivel, string> = {
  ok: "Buen momento para aplicar",
  precaucion: "Se puede, con precaución",
  no: "No conviene aplicar",
};

const CARTEL: Record<Nivel, string> = {
  ok: "border-ok bg-ok/10",
  precaucion: "border-precaucion bg-precaucion/10",
  no: "border-no bg-no/10",
};

const PUNTO: Record<Nivel, string> = { ok: "bg-ok", precaucion: "bg-precaucion", no: "bg-no" };

const BOTON = "min-h-11 rounded-lg px-4 text-sm font-semibold";
const BOTON_PRINCIPAL = `${BOTON} bg-primario text-white active:bg-primario-oscuro disabled:opacity-40`;
const BOTON_SECUNDARIO = `${BOTON} border border-primario/30 text-primario active:bg-primario/10`;

function textoDeVentana(ventana: Ventana | null, horas: HoraEnLote[]): string {
  if (!ventana) return "Sin ventana en las próximas 72 horas.";
  const bloque = etiquetaDeBloque(
    horas[ventana.desde].evaluacion.clima.hora,
    horas[ventana.hasta - 1].evaluacion.clima.hora,
  );
  return ventana.nivel === "ok"
    ? `Mejor ventana: ${bloque}`
    : `Sin dos horas verdes seguidas. Lo mejor, con precaución: ${bloque}`;
}

function textoDeAlcance(hora: HoraEnLote, config: Configuracion): string {
  const { alcance, diametroCritico, fraccionEnAire } = hora.evaluacion;
  if (alcance === null) return "Deriva difusa, de dirección incierta. No se dibuja zona.";

  const metros = (m: number) => (m < 1 ? "menos de 1 m" : `${numero(m)} m`);
  const distancia =
    alcance.maximo > alcance.minimo
      ? `entre ${numero(alcance.minimo)} y ${numero(alcance.maximo)} m`
      : metros(alcance.minimo);
  const aproximado = EQUIPOS[config.equipo].aproximado ? " (aproximado)" : "";
  return (
    `Alcance estimado: ${distancia}${aproximado}. ` +
    `Las gotas de menos de ${numero(diametroCritico)} µm no llegan al cultivo: ` +
    `son el ${numero(fraccionEnAire * 100, 1)} % del caldo.`
  );
}

function textoDeConfiguracion(config: Configuracion): string {
  const clase = CLASES_GOTA.find((c) => c.dvm === config.dvm);
  const gota = clase ? `gota ${clase.nombre.toLowerCase()}` : `gota de ${numero(config.dvm)} µm`;
  return `${EQUIPOS[config.equipo].nombre} · ${numero(config.altura, 2)} m · ${gota}`;
}

function Detalle({ hora, config }: { hora: HoraEnLote; config: Configuracion }) {
  const { clima, semaforo, rumboDeriva } = hora.evaluacion;
  const avisos = semaforo.motivos.filter((m) => m.nivel !== "ok");

  return (
    <div className="space-y-1.5 text-sm">
      <p>
        {semaforo.calma
          ? "Calma: la deriva no tiene dirección."
          : `Viento del ${cardinal(clima.direccion)} a ${numero(clima.viento, clima.viento < 10 ? 1 : 0)} km/h. La deriva va hacia el ${cardinal(rumboDeriva)}.`}
      </p>

      {hora.alcanzados.length > 0 && (
        <p className="font-medium text-no">
          La deriva alcanza: {hora.alcanzados.map((p) => p.nombre).join(", ")}.
        </p>
      )}
      {hora.alcanzadosSoloMaximo.length > 0 && (
        <p className="font-medium text-precaucion">
          El alcance máximo llega a: {hora.alcanzadosSoloMaximo.map((p) => p.nombre).join(", ")}.
        </p>
      )}

      {avisos.length > 0 && (
        <ul className="space-y-1">
          {avisos.map((aviso) => (
            <li key={aviso.variable} className="flex gap-2">
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${PUNTO[aviso.nivel]}`} />
              <span>{aviso.texto}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="text-texto-suave">{textoDeAlcance(hora, config)}</p>
    </div>
  );
}

export default function Panel(props: Props) {
  const { estado, esquinas, horas, indice, ventana, config } = props;
  const hora = horas[indice];

  return (
    // Con el pronóstico a la vista el alto queda fijo: si cambiara con el texto de cada
    // hora, el mapa saltaría al arrastrar la tira.
    <section
      className={`overflow-y-auto border-t border-black/10 bg-superficie px-4 pt-3 pb-4 ${
        estado === "listo" ? "h-[47dvh]" : "max-h-[58dvh]"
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
            <button type="button" className={BOTON_SECUNDARIO} onClick={props.alVerEjemplo}>
              Ver ejemplo en Zavalla
            </button>
          </div>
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
          <p className="text-sm">No se pudo traer el pronóstico. Revisá la conexión y probá de nuevo.</p>
          <button type="button" className={BOTON_PRINCIPAL} onClick={props.alReintentar}>
            Reintentar
          </button>
        </div>
      )}

      {estado === "listo" && hora && (
        <div className="space-y-3">
          <div className={`rounded-xl border-l-4 px-3 py-2 ${CARTEL[hora.color]}`}>
            <p className="text-xs font-medium text-texto-suave">
              {indice === 0 ? "Ahora · " : ""}
              {etiquetaDeHora(hora.evaluacion.clima.hora)}
            </p>
            <p className="text-lg leading-tight font-semibold">{TITULO[hora.color]}</p>
          </div>

          <button
            type="button"
            className="block w-full text-left text-sm font-medium text-primario underline-offset-2 disabled:text-texto-suave enabled:underline"
            disabled={!ventana}
            onClick={() => ventana && props.alCambiarHora(ventana.desde)}
          >
            {textoDeVentana(ventana, horas)}
          </button>

          <Tira horas={horas} indice={indice} ventana={ventana} alCambiar={props.alCambiarHora} />

          <Detalle hora={hora} config={config} />

          <div className="flex items-center justify-between gap-3 border-t border-black/10 pt-2">
            <p className="text-xs text-texto-suave">{textoDeConfiguracion(config)}</p>
            <button type="button" className="text-xs font-semibold text-primario underline" onClick={props.alMarcar}>
              Cambiar lote
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
