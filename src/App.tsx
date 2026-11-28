import { useCallback, useEffect, useMemo, useState } from "react";
import CorteLateral from "@/components/CorteLateral";
import IndicadorDeViento from "@/components/IndicadorDeViento";
import Mapa from "@/components/Mapa";
import Panel from "@/components/Panel";
import type { Estado } from "@/components/Panel";
import PanelEquipo from "@/components/PanelEquipo";
import PanelPuntos from "@/components/PanelPuntos";
import { tipoDePunto } from "@/components/tiposDePunto";
import { LOTE_DE_EJEMPLO, PUNTOS_DE_EJEMPLO } from "@/datos/ejemplo";
import { traerPronostico } from "@/datos/pronostico";
import { CLAVES, esConfiguracion, esListaDePuntos, esLote, guardar, leer } from "@/lib/guardado";
import { configuracionInicial } from "@/motor/equipos";
import { centroDeLote } from "@/motor/geometria";
import { evaluarHora } from "@/motor/hora";
import { evaluarHoraEnLote } from "@/motor/lote";
import type { PuntoSensible, TipoPunto } from "@/motor/lote";
import type { Configuracion, HoraClima, Punto } from "@/motor/tipos";
import { mejorVentana } from "@/motor/ventana";

type Modo = "principal" | "puntos" | "equipo";

export default function App() {
  const [lote, setLote] = useState<Punto[]>(() => leer(CLAVES.lote, esLote, []));
  const [puntos, setPuntos] = useState<PuntoSensible[]>(() => leer(CLAVES.puntos, esListaDePuntos, []));
  const [config, setConfig] = useState<Configuracion>(() =>
    leer(CLAVES.configuracion, esConfiguracion, configuracionInicial("autopropulsado")),
  );
  const [borrador, setBorrador] = useState<Punto[] | null>(null);
  const [modo, setModo] = useState<Modo>("principal");
  const [vista, setVista] = useState<"mapa" | "corte">("mapa");
  const [tipoNuevo, setTipoNuevo] = useState<TipoPunto | null>(null);
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [pronostico, setPronostico] = useState<HoraClima[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);
  const [indice, setIndice] = useState(0);

  useEffect(() => guardar(CLAVES.lote, lote), [lote]);
  useEffect(() => guardar(CLAVES.puntos, puntos), [puntos]);
  useEffect(() => guardar(CLAVES.configuracion, config), [config]);

  useEffect(() => {
    if (lote.length < 3) return;
    let vigente = true;
    setPronostico(null);
    setFallo(false);
    traerPronostico(centroDeLote(lote))
      .then((horas) => {
        if (!vigente) return;
        setPronostico(horas);
        setIndice(0);
        setFallo(horas.length === 0);
      })
      .catch(() => {
        if (vigente) setFallo(true);
      });
    return () => {
      vigente = false;
    };
  }, [lote, intento]);

  const horas = useMemo(
    () => (pronostico ?? []).map((clima) => evaluarHoraEnLote(evaluarHora(clima, config), lote, puntos)),
    [pronostico, config, lote, puntos],
  );
  const ventana = useMemo(() => mejorVentana(horas.map((h) => h.color)), [horas]);
  const hora = horas[indice];

  const estado: Estado =
    borrador !== null
      ? "marcando"
      : lote.length < 3
        ? "inicio"
        : fallo
          ? "error"
          : pronostico === null
            ? "cargando"
            : modo === "principal"
              ? "listo"
              : modo;
  const conPronostico = estado === "listo" || estado === "puntos" || estado === "equipo";

  const alTocar = useCallback(
    (punto: Punto) => {
      if (borrador !== null) {
        setBorrador([...borrador, punto]);
        return;
      }
      if (modo === "puntos" && tipoNuevo) {
        const nombre = nombreNuevo.trim() || tipoDePunto(tipoNuevo).porDefecto;
        setPuntos((actuales) => [...actuales, { id: crypto.randomUUID(), tipo: tipoNuevo, nombre, ...punto }]);
        setNombreNuevo("");
      }
    },
    [borrador, modo, tipoNuevo, nombreNuevo],
  );

  // Para marcar el lote o un punto hace falta el mapa, se haya elegido o no el corte.
  const verCorte = vista === "corte" && conPronostico && modo !== "puntos" && hora !== undefined;

  const cerrarModo = () => {
    setModo("principal");
    setTipoNuevo(null);
    setNombreNuevo("");
  };

  return (
    <div className="flex h-dvh flex-col overflow-x-hidden bg-fondo text-texto">
      <header className="flex items-baseline gap-2 bg-primario px-4 py-2.5 text-white">
        <h1 className="text-base leading-tight font-semibold">Derivapp</h1>
        <p className="text-xs font-medium text-white/70">AgroConnect</p>
      </header>

      <main className="relative min-h-0 flex-1">
        <Mapa
          lote={lote}
          borrador={borrador}
          zona={conPronostico ? (hora?.zona ?? null) : null}
          zonaMaxima={conPronostico ? (hora?.zonaMaxima ?? null) : null}
          nivel={hora?.color ?? "ok"}
          puntos={puntos}
          alcanzados={conPronostico ? (hora?.alcanzados ?? []).map((p) => p.id).join(",") : ""}
          enRango={conPronostico ? (hora?.alcanzadosSoloMaximo ?? []).map((p) => p.id).join(",") : ""}
          apuntando={modo === "puntos" && tipoNuevo !== null}
          // El panel cambia de alto al mostrar el pronóstico: ahí el mapa vuelve a encuadrar.
          encuadre={conPronostico ? 1 : 0}
          oculto={verCorte}
          alTocar={alTocar}
        />

        {verCorte && <CorteLateral hora={hora} config={config} lote={lote} puntos={puntos} />}

        {conPronostico && !verCorte && hora && <IndicadorDeViento hora={hora} />}

        {conPronostico && modo !== "puntos" && (
          <div className="absolute top-3 left-3 z-[1100] flex overflow-hidden rounded-lg bg-superficie text-xs font-semibold shadow-md">
            {(["mapa", "corte"] as const).map((opcion) => (
              <button
                key={opcion}
                type="button"
                aria-pressed={vista === opcion}
                onClick={() => setVista(opcion)}
                className={`min-h-9 px-3 ${vista === opcion ? "bg-primario text-white" : "text-primario"}`}
              >
                {opcion === "mapa" ? "Mapa" : "De costado"}
              </button>
            ))}
          </div>
        )}
      </main>

      <Panel
        estado={estado}
        esquinas={borrador?.length ?? 0}
        horas={horas}
        indice={indice}
        ventana={ventana}
        config={config}
        cantidadDePuntos={puntos.length}
        alCambiarHora={setIndice}
        alMarcar={() => {
          cerrarModo();
          setBorrador([]);
        }}
        alDeshacer={() => setBorrador((actual) => actual?.slice(0, -1) ?? null)}
        alConfirmar={() => {
          if (borrador && borrador.length >= 3) setLote(borrador);
          setBorrador(null);
        }}
        alCancelar={() => setBorrador(null)}
        alVerEjemplo={() => {
          setLote(LOTE_DE_EJEMPLO);
          setPuntos(PUNTOS_DE_EJEMPLO);
        }}
        alReintentar={() => setIntento((n) => n + 1)}
        alAbrirPuntos={() => setModo("puntos")}
        alAbrirEquipo={() => setModo("equipo")}
      >
        {estado === "puntos" && (
          <PanelPuntos
            puntos={puntos}
            tipoElegido={tipoNuevo}
            nombre={nombreNuevo}
            alElegirTipo={setTipoNuevo}
            alCambiarNombre={setNombreNuevo}
            alQuitar={(id) => setPuntos((actuales) => actuales.filter((p) => p.id !== id))}
            alCerrar={cerrarModo}
          />
        )}
        {estado === "equipo" && (
          <PanelEquipo config={config} hora={hora} alCambiar={setConfig} alCerrar={cerrarModo} />
        )}
      </Panel>
    </div>
  );
}
