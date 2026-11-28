import { etiquetaDeHora, partesDeHora } from "@/lib/formato";
import type { HoraEnLote } from "@/motor/lote";
import type { Nivel } from "@/motor/tipos";
import type { Ventana } from "@/motor/ventana";

const FONDO_DE_NIVEL: Record<Nivel, string> = {
  ok: "bg-ok",
  precaucion: "bg-precaucion",
  no: "bg-no",
};

interface Props {
  horas: HoraEnLote[];
  indice: number;
  ventana: Ventana | null;
  alCambiar: (indice: number) => void;
}

/** Cuántas horas seguidas tiene cada día, para repartir las etiquetas. */
function dias(horas: HoraEnLote[]): { clave: string; nombre: string; cantidad: number }[] {
  const grupos: { clave: string; nombre: string; cantidad: number }[] = [];
  for (const h of horas) {
    const { fecha, dia, diaDelMes } = partesDeHora(h.evaluacion.clima.hora);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.clave === fecha) ultimo.cantidad++;
    else grupos.push({ clave: fecha, nombre: `${dia} ${diaDelMes}`, cantidad: 1 });
  }
  return grupos;
}

/**
 * La tira de horas: un color por hora y un cursor que se arrastra.
 * Arriba va un control deslizante transparente, que es el que recibe el dedo.
 */
export default function Tira({ horas, indice, ventana, alCambiar }: Props) {
  const total = horas.length;
  const porcentaje = (posicion: number) => `${(posicion / total) * 100}%`;

  return (
    <div>
      <div className="mb-1 flex text-[11px] font-medium text-texto-suave">
        {dias(horas).map((d) => (
          <span
            key={d.clave}
            className="overflow-hidden border-l border-texto-suave/40 pl-1 whitespace-nowrap first:border-l-0 first:pl-0"
            style={{ flexGrow: d.cantidad, flexBasis: 0 }}
          >
            {/* Con menos de 9 horas el nombre del día no entra en su tramo y quedaba cortado. */}
            {d.cantidad >= 9 ? d.nombre : ""}
          </span>
        ))}
      </div>

      <div className="relative h-10">
        <div className="absolute inset-x-0 top-1.5 bottom-1.5 flex overflow-hidden rounded-md">
          {horas.map((h) => (
            <div key={h.evaluacion.clima.hora} className={`flex-1 ${FONDO_DE_NIVEL[h.color]}`} />
          ))}
        </div>

        {ventana && (
          <div
            className="pointer-events-none absolute top-0 h-1 rounded-full bg-primario"
            style={{ left: porcentaje(ventana.desde), width: porcentaje(ventana.hasta - ventana.desde) }}
          />
        )}

        <div
          className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 rounded-full bg-texto shadow-[0_0_0_2px_#fff]"
          style={{ left: porcentaje(indice + 0.5) }}
        />

        <input
          type="range"
          min={0}
          max={total - 1}
          step={1}
          value={indice}
          onChange={(evento) => alCambiar(Number(evento.target.value))}
          aria-label="Hora del pronóstico"
          aria-valuetext={horas[indice] ? etiquetaDeHora(horas[indice].evaluacion.clima.hora) : undefined}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}
