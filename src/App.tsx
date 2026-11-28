import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ComoSeCalcula from "@/components/ComoSeCalcula";
import CorteLateral from "@/components/CorteLateral";
import IndicadorDeViento from "@/components/IndicadorDeViento";
import Mapa from "@/components/Mapa";
import Panel from "@/components/Panel";
import type { Estado } from "@/components/Panel";
import PanelEquipo from "@/components/PanelEquipo";
import PanelPuntos from "@/components/PanelPuntos";
import { tipoDePunto } from "@/components/tiposDePunto";
import { LOTE_DE_EJEMPLO, PUNTOS_DE_EJEMPLO } from "@/datos/ejemplo";
import { claveDeLugar, horasVigentes, traerPronostico } from "@/datos/pronostico";
import {
  CLAVES,
  esConfiguracion,
  esListaDePuntos,
  esLote,
  esPronosticoGuardado,
  guardar,
  leer,
} from "@/lib/guardado";
import type { PronosticoGuardado } from "@/lib/guardado";
import { configuracionInicial } from "@/motor/equipos";
import { centroDeLote } from "@/motor/geometria";
import { evaluarHora } from "@/motor/hora";
import { evaluarHoraEnLote } from "@/motor/lote";
import type { PuntoSensible, TipoPunto } from "@/motor/lote";
import type { Configuracion, HoraClima, Punto } from "@/motor/tipos";
import { mejorVentana } from "@/motor/ventana";

type Modo = "principal" | "puntos" | "equipo";

/** El pronóstico que se está mostrando y de qué lugar es. */
interface PronosticoEnPantalla {
  clave: string;
  horas: HoraClima[];
  traido: string;
}

/** Con menos horas que estas, un pronóstico guardado ya no sirve de respaldo. */
const HORAS_MINIMAS_DE_RESPALDO = 6;

/** "de las 12:31", o "de ayer a las 22:10" si no es de hoy. */
function horaDeReloj(iso: string): string {
  const fecha = new Date(iso);
  const reloj = fecha.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  const esDeHoy = fecha.toDateString() === new Date().toDateString();
  return esDeHoy ? `de las ${reloj}` : `del ${fecha.toLocaleDateString("es-AR", { day: "numeric", month: "numeric" })} a las ${reloj}`;
}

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
  const [pronostico, setPronostico] = useState<PronosticoEnPantalla | null>(null);
  const [fallo, setFallo] = useState(false);
  const [sinConexion, setSinConexion] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const [intento, setIntento] = useState(0);
  /** La hora elegida en la tira. Null es la hora en curso. */
  const [horaElegida, setHoraElegida] = useState<string | null>(null);
  const [ubicacion, setUbicacion] = useState<{ punto: Punto; marca: number } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [verAyuda, setVerAyuda] = useState(false);

  useEffect(() => guardar(CLAVES.lote, lote), [lote]);
  useEffect(() => guardar(CLAVES.puntos, puntos), [puntos]);
  useEffect(() => guardar(CLAVES.configuracion, config), [config]);

  const enPantalla = useRef(pronostico);
  useEffect(() => {
    enPantalla.current = pronostico;
  }, [pronostico]);

  // Lo guardado se muestra enseguida, y lo nuevo lo reemplaza cuando llega. Si no hay
  // señal, la app sigue andando con el último pronóstico que pudo traer.
  useEffect(() => {
    if (lote.length < 3) return;
    let vigente = true;
    const centro = centroDeLote(lote);
    const clave = claveDeLugar(centro);
    const ahora = new Date();

    const guardado = leer<PronosticoGuardado | null>(
      CLAVES.pronostico,
      (dato): dato is PronosticoGuardado | null => esPronosticoGuardado(dato),
      null,
    );
    let respaldo: PronosticoEnPantalla | null = null;
    if (guardado !== null && guardado.clave === clave) {
      const vigentes = horasVigentes(guardado.horas, guardado.desfaseSegundos, ahora);
      if (vigentes.length >= HORAS_MINIMAS_DE_RESPALDO) {
        respaldo = { clave, horas: vigentes, traido: guardado.traido };
      }
    }
    const hayRespaldo = respaldo !== null;

    setFallo(false);
    setActualizando(true);
    setPronostico((actual) => (actual?.clave === clave ? actual : respaldo));

    traerPronostico(centro, ahora)
      .then((nuevo) => {
        if (!vigente) return;
        guardar(CLAVES.pronostico, { clave, ...nuevo } satisfies PronosticoGuardado);
        setPronostico({ clave, horas: nuevo.horas, traido: nuevo.traido });
        setSinConexion(false);
        setFallo(nuevo.horas.length === 0);
      })
      .catch(() => {
        if (!vigente) return;
        if (enPantalla.current?.clave === clave || hayRespaldo) setSinConexion(true);
        else setFallo(true);
      })
      .finally(() => {
        if (vigente) setActualizando(false);
      });

    return () => {
      vigente = false;
    };
  }, [lote, intento]);

  // El aviso se borra solo.
  useEffect(() => {
    if (!aviso) return;
    const reloj = setTimeout(() => setAviso(null), 4500);
    return () => clearTimeout(reloj);
  }, [aviso]);

  const horas = useMemo(
    () => (pronostico?.horas ?? []).map((clima) => evaluarHoraEnLote(evaluarHora(clima, config), lote, puntos)),
    [pronostico, config, lote, puntos],
  );
  const ventana = useMemo(() => mejorVentana(horas.map((h) => h.color)), [horas]);
  // Si la hora elegida ya pasó o no está en el pronóstico, se vuelve a la hora en curso.
  const indice = Math.max(
    0,
    horas.findIndex((h) => h.evaluacion.clima.hora === horaElegida),
  );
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

  const irAMiUbicacion = () => {
    if (!("geolocation" in navigator)) {
      setAviso("Este navegador no informa la ubicación.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (posicion) =>
        setUbicacion({
          punto: { lat: posicion.coords.latitude, lon: posicion.coords.longitude },
          marca: Date.now(),
        }),
      () => setAviso("No se pudo obtener tu ubicación. Revisá el permiso del navegador."),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  // Para marcar el lote o un punto hace falta el mapa, se haya elegido o no el corte.
  const verCorte = vista === "corte" && conPronostico && modo !== "puntos" && hora !== undefined;

  const cerrarModo = () => {
    setModo("principal");
    setTipoNuevo(null);
    setNombreNuevo("");
  };

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-fondo text-texto">
      <header className="flex items-center gap-2 bg-primario px-4 py-2 text-white">
        <h1 className="text-base leading-tight font-semibold">Derivapp</h1>
        <p className="text-xs font-medium text-white/70">AgroConnect</p>
        <button
          type="button"
          onClick={() => setVerAyuda(true)}
          className="ml-auto min-h-11 rounded-lg border border-white/40 px-3 text-xs font-semibold active:bg-white/15"
        >
          Cómo se calcula
        </button>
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
          ubicacion={ubicacion}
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
                className={`min-h-11 px-3 ${vista === opcion ? "bg-primario text-white" : "text-primario"}`}
              >
                {opcion === "mapa" ? "Mapa" : "De costado"}
              </button>
            ))}
          </div>
        )}

        {!verCorte && (
          <button
            type="button"
            onClick={irAMiUbicacion}
            aria-label="Ir a mi ubicación"
            title="Ir a mi ubicación"
            className="absolute bottom-8 left-3 z-[1100] grid size-11 place-items-center rounded-full bg-superficie text-primario shadow-md active:bg-fondo"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="6.5" />
              <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
              <path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" strokeLinecap="round" />
            </svg>
          </button>
        )}

        {aviso && (
          <p
            role="status"
            className="absolute inset-x-3 bottom-3 z-[1200] rounded-lg bg-texto px-3 py-2 text-center text-sm font-medium text-white shadow-lg"
          >
            {aviso}
          </p>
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
        horaDelPronostico={pronostico ? horaDeReloj(pronostico.traido) : ""}
        sinConexion={sinConexion}
        actualizando={actualizando}
        alActualizar={() => setIntento((n) => n + 1)}
        alIrAMiUbicacion={irAMiUbicacion}
        alCambiarHora={(nuevo) => setHoraElegida(horas[nuevo]?.evaluacion.clima.hora ?? null)}
        alMarcar={() => {
          cerrarModo();
          setBorrador([]);
        }}
        alDeshacer={() => setBorrador((actual) => actual?.slice(0, -1) ?? null)}
        alConfirmar={() => {
          if (borrador && borrador.length >= 3) {
            setLote(borrador);
            setHoraElegida(null);
          }
          setBorrador(null);
        }}
        alCancelar={() => setBorrador(null)}
        alVerEjemplo={() => {
          setLote(LOTE_DE_EJEMPLO);
          setPuntos(PUNTOS_DE_EJEMPLO);
          setHoraElegida(null);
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

      {verAyuda && <ComoSeCalcula alCerrar={() => setVerAyuda(false)} />}
    </div>
  );
}
