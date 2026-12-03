import { useState } from "react";
import { costoPorHectarea, gananciaPorHectarea, hectareasDeEquilibrio } from "./costos";
import { ESPACIO, leerNumero, plata, simple } from "./numeros";
import { BotonSecundario, Campo, Nota, Resultado, Seccion, esTexto, useGuardado } from "./ui";

const EJEMPLO = { costo: 9, viatico: 1.2, cobro: 14, hectareas: 50, km: 40 };
const HECTAREAS_DE_LA_TABLA = [10, 20, 30, 50, 75, 100, 150, 200];

// Ganar es el resultado esperado, no un estado: va en el color de marca. Solo la pérdida se señala.
const colorDeLaGanancia = (ganancia: number) => (ganancia > 0 ? "text-primario" : ganancia < 0 ? "text-no" : "text-precaucion");

export default function PantallaCostos() {
  const [costoTexto, setCostoTexto] = useGuardado("derivapp-costos-costo", esTexto, "");
  const [viaticoTexto, setViaticoTexto] = useGuardado("derivapp-costos-viatico", esTexto, "");
  const [cobroTexto, setCobroTexto] = useGuardado("derivapp-costos-cobro", esTexto, "");
  const [hectareasTexto, setHectareasTexto] = useState("");
  const [kmTexto, setKmTexto] = useState("");

  const numeros = [costoTexto, viaticoTexto, cobroTexto].map(leerNumero);
  const numerosPropios = numeros.every((valor) => valor !== null);
  const [abierto, setAbierto] = useState(!numerosPropios);
  const [costo, viatico, cobro] = numerosPropios ? (numeros as number[]) : [EJEMPLO.costo, EJEMPLO.viatico, EJEMPLO.cobro];

  const leidas = leerNumero(hectareasTexto);
  const hectareasPropias = leidas !== null && leidas > 0 ? leidas : null;
  const kmPropios = leerNumero(kmTexto);
  const hectareas = hectareasPropias ?? EJEMPLO.hectareas;
  const km = kmPropios ?? EJEMPLO.km;
  const esEjemplo = !(numerosPropios && hectareasPropias !== null && kmPropios !== null);

  const trabajo = `${simple(hectareas)}${ESPACIO}ha · ${simple(km)}${ESPACIO}km en total, ida y vuelta`;
  const resumen = numerosPropios
    ? `Costo ${plata(costo)}/ha · viático ${plata(viatico)}/km · cobro ${plata(cobro)}/ha`
    : "Cargá tu costo, tu viático y lo que cobrás. Quedan guardados.";
  const gananciaPorHa = gananciaPorHectarea(cobro, costo, viatico, km, hectareas);
  const equilibrio = hectareasDeEquilibrio(cobro, costo, viatico, km);
  const colorDelResultado = esEjemplo ? "text-texto-suave" : colorDeLaGanancia(gananciaPorHa);

  return (
    <div className="space-y-4">
      <Seccion
        titulo="Tus números"
        accion={<BotonSecundario onClick={() => setAbierto(!abierto)}>{abierto ? "Listo" : "Cambiar"}</BotonSecundario>}
      >
        {abierto ? (
          <>
            <div className="grid gap-2 sm:grid-cols-3">
              <Campo titulo="Costo por ha" unidad="USD" ejemplo="ej. 9" valor={costoTexto} alCambiar={setCostoTexto} />
              <Campo titulo="Viático por km" unidad="USD" ejemplo="ej. 1,20" valor={viaticoTexto} alCambiar={setViaticoTexto} />
              <Campo titulo="Cobro por ha" unidad="USD" ejemplo="ej. 14" valor={cobroTexto} alCambiar={setCobroTexto} />
            </div>
            <Nota>Quedan guardados para la próxima vez.</Nota>
          </>
        ) : (
          <p className="text-sm">{resumen}</p>
        )}
      </Seccion>

      <Seccion titulo="El trabajo de hoy">
        <Campo
          titulo="Superficie"
          unidad="ha"
          ejemplo="ej. 50"
          valor={hectareasTexto}
          alCambiar={setHectareasTexto}
          atajos={["20", "50", "100", "200"]}
        />
        <Campo
          titulo="Recorrido, ida y vuelta"
          unidad="km"
          ejemplo="ej. 40"
          valor={kmTexto}
          alCambiar={setKmTexto}
          atajos={["20", "50", "100", "200"]}
        />
      </Seccion>

      <Resultado titulo={esEjemplo ? `Ejemplo: ${trabajo}` : `Tu trabajo: ${trabajo}`} ejemplo={esEjemplo}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-texto-suave">Ganancia del trabajo</p>
            <p className={`text-2xl font-bold tabular-nums ${colorDelResultado}`}>{plata(gananciaPorHa * hectareas)}</p>
          </div>
          <div>
            <p className="text-xs text-texto-suave">Por hectárea</p>
            <p className={`text-2xl font-bold tabular-nums ${colorDelResultado}`}>{plata(gananciaPorHa)}</p>
          </div>
        </div>
        <dl className="divide-y divide-slate-200 text-sm">
          {[
            ["Cobrás", plata(cobro * hectareas)],
            ["Costo del dron", plata(-costo * hectareas)],
            ["Viático", plata(-viatico * km)],
            ["Costo por hectárea", plata(costoPorHectarea(costo, viatico, km, hectareas))],
          ].map(([etiqueta, valor]) => (
            <div key={etiqueta} className="flex justify-between gap-3 py-1.5">
              <dt className="text-texto-suave">{etiqueta}</dt>
              <dd className="font-semibold tabular-nums">{valor}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm font-medium">
          {equilibrio === null
            ? "Con ese cobro no cubrís el costo del dron, sin importar las hectáreas."
            : `Con ese recorrido empezás a ganar con más de ${simple(equilibrio, 1)}${ESPACIO}ha.`}
        </p>
        {esEjemplo && (
          <Nota>
            {numerosPropios
              ? "Es un ejemplo con tus números. Cargá la superficie y el recorrido para ver tu trabajo."
              : "Es un ejemplo con números de referencia. Cargá los tuyos para ver tu resultado."}
          </Nota>
        )}
      </Resultado>

      <Seccion titulo={`Con ${simple(km)}${ESPACIO}km de recorrido, según las hectáreas`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-texto-suave">
              <th className="py-1 text-left font-semibold">Ha</th>
              <th className="py-1 text-right font-semibold">Costo por ha</th>
              <th className="py-1 text-right font-semibold">Ganancia por ha</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {HECTAREAS_DE_LA_TABLA.map((fila) => {
              const ganancia = gananciaPorHectarea(cobro, costo, viatico, km, fila);
              const esElTrabajo = !esEjemplo && fila === hectareas;
              return (
                <tr key={fila} className={esElTrabajo ? "bg-primario/10 font-bold" : ""}>
                  <td className="px-1 py-1.5 tabular-nums">{simple(fila)}</td>
                  <td className="px-1 py-1.5 text-right tabular-nums">{plata(costoPorHectarea(costo, viatico, km, fila))}</td>
                  <td className={`px-1 py-1.5 text-right tabular-nums ${ganancia < 0 ? "text-no" : ""}`}>{plata(ganancia)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Seccion>
    </div>
  );
}
