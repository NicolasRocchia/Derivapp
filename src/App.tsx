import { useCallback, useEffect, useMemo, useState } from "react";
import ComoSeCalcula from "@/components/ComoSeCalcula";
import CorteLateral from "@/components/CorteLateral";
import IndicadorDeViento from "@/components/IndicadorDeViento";
import Mapa from "@/components/Mapa";
import Panel from "@/components/Panel";
import type { Estado, Falla } from "@/components/Panel";
import PanelEquipo from "@/components/PanelEquipo";
import PanelPuntos from "@/components/PanelPuntos";
import { tipoDePunto } from "@/components/tiposDePunto";
import { LOTE_DE_EJEMPLO, PUNTOS_DE_EJEMPLO } from "@/datos/ejemplo";
import Herramientas from "@/herramientas/Herramientas";
import { useRuta } from "@/herramientas/ruta";
import { ServicioSaturado, claveDeLugar, frescura, horaLocal, traerPronostico } from "@/datos/pronostico";
import { esLoteDeEjemplo, pronosticoDeEjemplo, usaDatosDeEjemplo } from "@/datos/pronosticoDeEjemplo";
import {
  CLAVES,
  CLAVES_ANTERIORES,
  convertirConfiguracionV1,
  esConfiguracion,
  esListaDePuntos,
  esLote,
  esPronosticoGuardado,
  guardar,
  leer,
} from "@/lib/guardado";
import type { PronosticoGuardado } from "@/lib/guardado";
import { MODO_DEMO } from "@/lib/demo";
import { useVersionNueva } from "@/lib/versionNueva";
import { configuracionInicial } from "@/motor/equipos";
import { areaDeLote, centroDeLote } from "@/motor/geometria";
import { evaluarHora } from "@/motor/hora";
import type { PuntoSensible, TipoPunto } from "@/motor/lote";
import { peor } from "@/motor/tipos";
import type { Configuracion, Punto } from "@/motor/tipos";
import { mejorVentana } from "@/motor/ventana";

type Modo = "principal" | "puntos" | "equipo";

/** Por debajo de esto no es un lote: son esquinas repetidas o en línea. En metros cuadrados. */
const AREA_MINIMA_DE_LOTE = 100;

/** "de las 12:31", o "del 27/11 a las 22:10" si no es de hoy. */
function horaDeReloj(iso: string): string {
  const fecha = new Date(iso);
  const reloj = fecha.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  const esDeHoy = fecha.toDateString() === new Date().toDateString();
  return esDeHoy
    ? `de las ${reloj}`
    : `del ${fecha.toLocaleDateString("es-AR", { day: "numeric", month: "numeric" })} a las ${reloj}`;
}

const cualquiera = (_dato: unknown): _dato is unknown => true;
const esPronosticoONada =(dato: unknown): dato is PronosticoGuardado | null => esPronosticoGuardado(dato);

const recordar: typeof guardar = MODO_DEMO ? () => {} : guardar;
/**
 * La demostración arranca con gota fina: la zona de deriva se ve bien en el mapa, y pasar
 * a una gota más gruesa muestra cuánto se achica.
 */
const CONFIGURACION_DE_LA_DEMO: Configuracion = {
  ...configuracionInicial("autopropulsado"),
  gota: "fina",
};

/**
 * La configuración guardada. Una del formato anterior se convierte y se avisa qué cambió; la
 * vieja queda donde estaba, por si otra pestaña con la versión anterior la sigue leyendo.
 */
function configuracionGuardada(): { config: Configuracion; aviso: string | null } {
  if (MODO_DEMO) return { config: CONFIGURACION_DE_LA_DEMO, aviso: null };
  const actual = leer<Configuracion | null>(CLAVES.configuracion, (d): d is Configuracion | null => esConfiguracion(d), null);
  if (actual) return { config: actual, aviso: null };
  const anterior = convertirConfiguracionV1(leer(CLAVES_ANTERIORES.configuracion, cualquiera, null));
  if (!anterior) return { config: configuracionInicial("autopropulsado"), aviso: null };
  const cambios = anterior.cambios.length > 0 ? `: ${anterior.cambios.join(" y ")}` : "";
  return { config: anterior.config, aviso: `Se actualizó el modelo de deriva y los alcances cambiaron${cambios}.` };
}

export default function App() {
  const [lote, setLote] = useState<Punto[]>(() => (MODO_DEMO ? LOTE_DE_EJEMPLO : leer(CLAVES.lote, esLote, [])));
  const [puntos, setPuntos] = useState<PuntoSensible[]>(() =>
    MODO_DEMO ? PUNTOS_DE_EJEMPLO : leer(CLAVES.puntos, esListaDePuntos, []),
  );
  const [inicial] = useState(configuracionGuardada);
  const [config, setConfig] = useState<Configuracion>(inicial.config);
  const [borrador, setBorrador] = useState<Punto[] | null>(null);
  const [modo, setModo] = useState<Modo>("principal");
  const [vista, setVista] = useState<"mapa" | "corte">("mapa");
  const [tipoNuevo, setTipoNuevo] = useState<TipoPunto | null>(null);
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [pronostico, setPronostico] = useState<PronosticoGuardado | null>(null);
  /** El último pedido del pronóstico que falló: para qué lugar y por qué. Null si salió bien. */
  const [falla, setFalla] = useState<{ clave: string; tipo: Falla } | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [intento, setIntento] = useState(0);
  /** La hora elegida en la tira. Null es la hora en curso. */
  const [horaElegida, setHoraElegida] = useState<string | null>(null);
  const [ubicacion, setUbicacion] = useState<{ punto: Punto; marca: number } | null>(null);
  const [aviso, setAviso] = useState<string | null>(inicial.aviso);
  const [verAyuda, setVerAyuda] = useState(false);
  /** Cuántas veces se pidió volver a encuadrar el mapa. */
  const [encuadres, setEncuadres] = useState(0);
  const version = useVersionNueva();
  const { ruta, ir, volver } = useRuta();

  // El reloj de la app. Sin él, una pantalla abierta desde el mediodía seguiría llamando
  // "ahora" a las 12 a las tres de la tarde. También se pone en hora al volver a la app.
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const ponerEnHora = () => setAhora(Date.now());
    const reloj = setInterval(ponerEnHora, 30_000);
    document.addEventListener("visibilitychange", ponerEnHora);
    window.addEventListener("focus", ponerEnHora);
    return () => {
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", ponerEnHora);
      window.removeEventListener("focus", ponerEnHora);
    };
  }, []);
  const horaDelReloj = Math.floor(ahora / 3_600_000);

  // El pronóstico es del lote. Sin lote, de donde está el aplicador, para que vea el clima
  // antes de marcarlo.
  const hayLote = lote.length >= 3;
  const esEjemplo = useMemo(() => esLoteDeEjemplo(lote), [lote]);
  const lugar = useMemo<Punto | null>(
    () => (hayLote ? centroDeLote(lote) : (ubicacion?.punto ?? null)),
    [hayLote, lote, ubicacion],
  );

  useEffect(() => recordar(CLAVES.lote, lote), [lote]);
  useEffect(() => recordar(CLAVES.puntos, puntos), [puntos]);
  useEffect(() => recordar(CLAVES.configuracion, config), [config]);

  // El pronóstico se pide al cambiar el lote, al pedirlo el aplicador y con cada hora
  // nueva. Lo guardado se muestra enseguida y lo nuevo lo reemplaza cuando llega.
  useEffect(() => {
    if (!lugar) return;
    let vigente = true;
    const clave = claveDeLugar(lugar);
    // En la demostración el ejemplo no sale a la red: usa los datos de ejemplo.
    if (MODO_DEMO && esEjemplo) return;
    const guardado = leer(CLAVES.pronostico, esPronosticoONada, null);
    const respaldo = guardado?.clave === clave ? guardado : null;

    // La falla anterior no se borra al volver a pedir: si era de este lote, el aviso y
    // los datos de ejemplo siguen a la vista hasta que el pedido nuevo termine.
    setActualizando(true);
    setPronostico((actual) => (actual?.clave === clave ? actual : respaldo));

    traerPronostico(lugar)
      .then((nuevo) => {
        if (!vigente) return;
        const completo: PronosticoGuardado = { clave, ...nuevo };
        recordar(CLAVES.pronostico, completo);
        setPronostico(completo);
        setFalla(null);
      })
      .catch((error: unknown) => {
        if (vigente) setFalla({ clave, tipo: error instanceof ServicioSaturado ? "saturado" : "conexion" });
      })
      .finally(() => {
        if (vigente) setActualizando(false);
      });

    return () => {
      vigente = false;
    };
  }, [lugar, esEjemplo, intento, horaDelReloj]);

  // El aviso se borra solo.
  useEffect(() => {
    if (!aviso) return;
    const reloj = setTimeout(() => setAviso(null), 4500);
    return () => clearTimeout(reloj);
  }, [aviso]);

  const claveDelLugar = lugar ? claveDeLugar(lugar) : "";
  // Los datos de ejemplo son de Zavalla: solo valen para el lote de ejemplo, no para un lote
  // propio con el mismo centro ni para alguien que está parado ahí sin lote.
  const claveDelLote = esEjemplo ? claveDelLugar : "";
  const fallaDelLugar = falla?.clave === claveDelLugar ? falla.tipo : null;
  const fallaDelLote = hayLote ? fallaDelLugar : null;

  // Un pronóstico envejece: pasadas 3 horas no puede dar verde, y pasadas 12 no se usa.
  const edad = pronostico ? frescura(pronostico.traido, new Date(ahora)) : "vencido";
  // Si el pedido falló y no hay nada real para mostrar, o si es una demostración, el lote
  // de ejemplo se ve con datos de ejemplo. Se arman con cada hora nueva, para que
  // empiecen en la hora en curso.
  const deEjemplo = usaDatosDeEjemplo(claveDelLote, edad !== "vencido", fallaDelLote !== null, MODO_DEMO);
  const ejemplo = useMemo(
    () => (deEjemplo ? pronosticoDeEjemplo(new Date(horaDelReloj * 3_600_000)) : null),
    [deEjemplo, horaDelReloj],
  );
  const mostrado = ejemplo ?? (edad !== "vencido" ? pronostico : null);
  const pronosticoViejo = !deEjemplo && edad === "viejo";
  // Las horas que ya pasaron se sacan. La marca de la hora en curso cambia una vez por
  // hora, así que la tira no se recalcula con cada tic del reloj.
  const horaEnCurso = mostrado ? horaLocal(new Date(ahora), mostrado.desfaseSegundos) : "";
  const climas = useMemo(
    () => (mostrado ? mostrado.horas.filter((h) => h.hora >= horaEnCurso) : []),
    [mostrado, horaEnCurso],
  );

  const horas = useMemo(
    () =>
      climas.map((clima) => {
        const hora = evaluarHora(clima, config, lote, puntos);
        // Con datos viejos, lo mejor que puede ser una hora es amarilla. Una gris sigue gris.
        return pronosticoViejo ? { ...hora, color: peor(hora.color, "precaucion") } : hora;
      }),
    [climas, config, lote, puntos, pronosticoViejo],
  );
  const ventana = useMemo(() => mejorVentana(horas.map((h) => h.color)), [horas]);
  // Si la hora elegida ya pasó o no está en el pronóstico, se vuelve a la hora en curso.
  const indice = Math.max(
    0,
    horas.findIndex((h) => h.clima.hora === horaElegida),
  );
  const hora = horas[indice];
  const hayPronostico = horas.length > 0;

  const estado: Estado =
    borrador !== null
      ? "marcando"
      : lugar === null || (!hayLote && !hayPronostico)
        ? "inicio"
        : hayPronostico
          ? modo === "principal"
            ? "listo"
            : modo
          : actualizando
            ? "cargando"
            : "error";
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
    // Al cambiar el equipo la zona puede crecer mucho: se vuelve a encuadrar para verla entera.
    if (modo === "equipo") setEncuadres((n) => n + 1);
    setModo("principal");
    setTipoNuevo(null);
    setNombreNuevo("");
  };

  const confirmarLote = () => {
    if (!borrador || borrador.length < 3) return;
    if (areaDeLote(borrador) < AREA_MINIMA_DE_LOTE) {
      setAviso("Esas esquinas no arman un lote. Deshacé y marcalas siguiendo el borde.");
      return;
    }
    setLote(borrador);
    setHoraElegida(null);
    setBorrador(null);
  };

  const BOTON_DEL_MAPA =
    "grid size-11 place-items-center rounded-full bg-superficie text-primario shadow-md active:bg-fondo";

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-fondo text-texto">
      <header className="flex items-center gap-2 bg-primario py-1.5 pr-4 pl-1 text-white">
        <button
          type="button"
          onClick={() => ir("herramientas")}
          aria-label="Herramientas"
          title="Herramientas"
          className="grid size-11 shrink-0 place-items-center rounded-full active:bg-white/15"
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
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

      {version.disponible && (
        <div className="flex items-center justify-between gap-3 bg-acento px-4 py-1.5 text-sm font-medium text-white">
          <span>Hay una versión nueva de Derivapp.</span>
          <button
            type="button"
            onClick={version.actualizar}
            className="min-h-11 shrink-0 rounded-lg bg-white px-3 text-sm font-semibold text-acento"
          >
            Actualizar
          </button>
        </div>
      )}

      <main className="relative min-h-0 flex-1">
        <Mapa
          lote={lote}
          borrador={borrador}
          zona={conPronostico ? (hora?.zona ?? null) : null}
          nivel={hora?.color ?? "ok"}
          puntos={puntos}
          alcanzados={conPronostico ? (hora?.alcanzados ?? []).map((a) => a.punto.id).join(",") : ""}
          apuntando={modo === "puntos" && tipoNuevo !== null}
          // El panel cambia de alto al mostrar el pronóstico: ahí el mapa vuelve a encuadrar.
          encuadre={(conPronostico ? 1 : 0) + 2 * encuadres}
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
          <div className="absolute bottom-8 left-3 z-[1100] flex flex-col gap-2">
            {conPronostico && (
              <button
                type="button"
                onClick={() => setEncuadres((n) => n + 1)}
                aria-label="Encuadrar el lote y la zona de deriva"
                title="Encuadrar el lote y la zona de deriva"
                className={BOTON_DEL_MAPA}
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
                </svg>
              </button>
            )}
            <button
              type="button"
              onClick={irAMiUbicacion}
              aria-label="Ir a mi ubicación"
              title="Ir a mi ubicación"
              className={BOTON_DEL_MAPA}
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="6.5" />
                <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
                <path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" strokeLinecap="round" />
              </svg>
            </button>
          </div>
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
        hayLote={hayLote}
        horaDelPronostico={pronostico ? horaDeReloj(pronostico.traido) : ""}
        falla={fallaDelLugar}
        deEjemplo={deEjemplo}
        pronosticoViejo={pronosticoViejo}
        actualizando={actualizando}
        alActualizar={() => setIntento((n) => n + 1)}
        alIrAMiUbicacion={irAMiUbicacion}
        alCambiarHora={(nuevo) => setHoraElegida(horas[nuevo]?.clima.hora ?? null)}
        alMarcar={() => {
          cerrarModo();
          setBorrador([]);
        }}
        alDeshacer={() => setBorrador((actual) => actual?.slice(0, -1) ?? null)}
        alConfirmar={confirmarLote}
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
          <PanelEquipo config={config} hora={hora} deEjemplo={deEjemplo} alCambiar={setConfig} alCerrar={cerrarModo} />
        )}
      </Panel>

      {verAyuda && <ComoSeCalcula enDemostracion={MODO_DEMO} alCerrar={() => setVerAyuda(false)} />}

      {ruta && <Herramientas ruta={ruta} alIr={ir} alVolver={volver} />}
    </div>
  );
}
