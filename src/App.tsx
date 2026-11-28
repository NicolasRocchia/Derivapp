import { useCallback, useEffect, useMemo, useState } from "react";
import Mapa from "@/components/Mapa";
import Panel from "@/components/Panel";
import type { Estado } from "@/components/Panel";
import { LOTE_DE_EJEMPLO } from "@/datos/ejemplo";
import { traerPronostico } from "@/datos/pronostico";
import { configuracionInicial } from "@/motor/equipos";
import { centroDeLote } from "@/motor/geometria";
import { evaluarHora } from "@/motor/hora";
import { evaluarHoraEnLote } from "@/motor/lote";
import type { HoraClima, Punto } from "@/motor/tipos";
import { mejorVentana } from "@/motor/ventana";

const CLAVE_DEL_LOTE = "derivapp-lote-v1";

/** El lote queda guardado en el teléfono, para no marcarlo cada vez. */
function leerLote(): Punto[] {
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(CLAVE_DEL_LOTE) ?? "[]");
    const valido =
      Array.isArray(guardado) &&
      guardado.every((p) => typeof p?.lat === "number" && typeof p?.lon === "number");
    return valido ? (guardado as Punto[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [lote, setLote] = useState<Punto[]>(leerLote);
  const [borrador, setBorrador] = useState<Punto[] | null>(null);
  const [config] = useState(() => configuracionInicial("autopropulsado"));
  const [pronostico, setPronostico] = useState<HoraClima[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);
  const [indice, setIndice] = useState(0);

  useEffect(() => {
    localStorage.setItem(CLAVE_DEL_LOTE, JSON.stringify(lote));
  }, [lote]);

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
    () => (pronostico ?? []).map((clima) => evaluarHoraEnLote(evaluarHora(clima, config), lote, [])),
    [pronostico, config, lote],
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
            : "listo";

  // El panel cambia de alto al pasar a "listo": ahí el mapa vuelve a encuadrar el lote.
  const encuadre = estado === "listo" ? 1 : 0;

  const alTocar = useCallback((punto: Punto) => {
    setBorrador((actual) => (actual === null ? null : [...actual, punto]));
  }, []);

  return (
    <div className="flex h-dvh flex-col bg-fondo text-texto">
      <header className="flex items-baseline gap-2 bg-primario px-4 py-2.5 text-white">
        <h1 className="text-base leading-tight font-semibold">Derivapp</h1>
        <p className="text-xs font-medium text-white/70">AgroConnect</p>
      </header>

      <main className="relative min-h-0 flex-1">
        <Mapa
          lote={lote}
          borrador={borrador}
          zona={estado === "listo" ? (hora?.zona ?? null) : null}
          zonaMaxima={estado === "listo" ? (hora?.zonaMaxima ?? null) : null}
          nivel={hora?.color ?? "ok"}
          encuadre={encuadre}
          alTocar={alTocar}
        />
      </main>

      <Panel
        estado={estado}
        esquinas={borrador?.length ?? 0}
        horas={horas}
        indice={indice}
        ventana={ventana}
        config={config}
        alCambiarHora={setIndice}
        alMarcar={() => setBorrador([])}
        alDeshacer={() => setBorrador((actual) => actual?.slice(0, -1) ?? null)}
        alConfirmar={() => {
          if (borrador && borrador.length >= 3) setLote(borrador);
          setBorrador(null);
        }}
        alCancelar={() => setBorrador(null)}
        alVerEjemplo={() => setLote(LOTE_DE_EJEMPLO)}
        alReintentar={() => setIntento((n) => n + 1)}
      />
    </div>
  );
}
