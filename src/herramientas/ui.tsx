import { useId, useState } from "react";
import type { ReactNode } from "react";
import { MODO_DEMO } from "@/lib/demo";
import { guardar, leer } from "@/lib/guardado";
import { lecturaAmbigua, leerNumero } from "./numeros";

export function useGuardado<T>(clave: string, esValido: (dato: unknown) => dato is T, inicial: T): [T, (valor: T) => void] {
  const [valor, setValor] = useState<T>(() => (MODO_DEMO ? inicial : leer(clave, esValido, inicial)));
  const cambiar = (nuevo: T) => {
    setValor(nuevo);
    if (!MODO_DEMO) guardar(clave, nuevo);
  };
  return [valor, cambiar];
}

export const esTexto = (dato: unknown): dato is string => typeof dato === "string";
export const esBooleano = (dato: unknown): dato is boolean => typeof dato === "boolean";

export const TARJETA = "rounded-xl bg-superficie p-4 shadow-sm ring-1 ring-black/5";
export const SUBTITULO = "text-sm font-semibold text-texto-suave";
const OPCION = "min-h-11 rounded-lg border px-3 text-sm font-semibold";
const elegida = (si: boolean) => (si ? "border-primario bg-primario text-white" : "border-primario/30 bg-superficie text-primario");

export function Seccion({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) {
  return (
    <section className={`${TARJETA} space-y-3`}>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  );
}

interface PropsDeCampo {
  titulo: string;
  unidad?: string;
  valor: string;
  ejemplo?: string;
  alCambiar: (valor: string) => void;
  atajos?: string[];
  deshabilitado?: boolean;
}

export function Campo({ titulo, unidad, valor, ejemplo, alCambiar, atajos, deshabilitado }: PropsDeCampo) {
  const id = useId();
  const lectura = lecturaAmbigua(valor);
  const invalido = valor.trim() !== "" && leerNumero(valor) === null;
  const elegido = leerNumero(valor);

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-texto-suave">
        {titulo}
      </label>
      <div
        className={`flex min-h-12 items-center rounded-lg border bg-superficie focus-within:ring-2 focus-within:ring-primario/40 ${
          invalido ? "border-no" : "border-slate-300"
        } ${deshabilitado ? "opacity-50" : ""}`}
      >
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={valor}
          disabled={deshabilitado}
          placeholder={ejemplo}
          aria-invalid={invalido}
          onChange={(evento) => alCambiar(evento.target.value.replace(/[^\d.,]/g, ""))}
          className="min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-slate-400"
        />
        {unidad && <span className="shrink-0 pr-3 text-sm text-texto-suave">{unidad}</span>}
      </div>
      {invalido && <p className="mt-1 text-xs font-medium text-no">No es una cantidad válida.</p>}
      {lectura && <p className="mt-1 text-xs font-medium text-precaucion">{lectura}</p>}
      {atajos && !deshabilitado && (
        <div className="mt-1.5 flex gap-1.5" role="group" aria-label={`Valores comunes de ${titulo.toLowerCase()}`}>
          {atajos.map((atajo) => (
            <button
              key={atajo}
              type="button"
              aria-pressed={elegido === leerNumero(atajo)}
              onClick={() => alCambiar(atajo)}
              className={`min-h-9 flex-1 rounded-full border px-2 text-sm font-semibold ${elegida(elegido === leerNumero(atajo))}`}
            >
              {atajo}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Opciones<T extends string | number | boolean>({
  opciones,
  valor,
  alCambiar,
  etiqueta,
}: {
  opciones: { valor: T; texto: string }[];
  valor: T;
  alCambiar: (valor: T) => void;
  etiqueta: string;
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-2" role="group" aria-label={etiqueta}>
      {opciones.map((opcion) => (
        <button
          key={String(opcion.valor)}
          type="button"
          aria-pressed={opcion.valor === valor}
          onClick={() => alCambiar(opcion.valor)}
          className={`${OPCION} ${elegida(opcion.valor === valor)}`}
        >
          {opcion.texto}
        </button>
      ))}
    </div>
  );
}

export function BotonSecundario({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-10 rounded-lg border border-primario/30 px-4 text-sm font-semibold text-primario active:bg-fondo"
    >
      {children}
    </button>
  );
}

export function Resultado({ titulo, ejemplo, children }: { titulo: string; ejemplo: boolean; children: ReactNode }) {
  return (
    <section
      aria-live="polite"
      className={`space-y-3 rounded-xl border p-4 ${ejemplo ? "border-slate-200 bg-slate-100" : "border-primario/25 bg-primario/5"}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        {ejemplo && (
          <span className="rounded bg-texto-suave px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white">EJEMPLO</span>
        )}
        <h2 className={`text-sm font-semibold ${ejemplo ? "text-texto-suave" : "text-primario"}`}>{titulo}</h2>
      </div>
      {children}
    </section>
  );
}

export function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <p className="text-xs text-texto-suave">{etiqueta}</p>
      <p className="text-base font-semibold">{valor}</p>
    </div>
  );
}

export function Nota({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-relaxed text-texto-suave">{children}</p>;
}
