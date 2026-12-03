import { useState } from "react";
import { cada100Litros, porHectarea, porcentajeDelCaldo } from "./dosis";
import { ESPACIO, leerNumero, simple } from "./numeros";
import { Campo, Opciones, Seccion, esBooleano, useGuardado } from "./ui";

const EJEMPLO = { volumen: 80, concentracion: 200, dosis: 500 };

function Conversion({ propia, valor, porcentaje, nota }: { propia: boolean; valor: string; porcentaje: string | null; nota: string }) {
  return (
    <div aria-live="polite" className={`rounded-lg px-3 py-2.5 ${propia ? "bg-primario/10" : "bg-slate-200/70"}`}>
      {!propia && (
        <span className="mb-1 inline-block rounded bg-texto-suave px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white">
          EJEMPLO
        </span>
      )}
      <p className={`text-xl font-bold tabular-nums ${propia ? "text-primario" : "text-texto-suave"}`}>{valor}</p>
      {porcentaje && <p className="text-sm text-texto-suave">{porcentaje}</p>}
      {nota && <p className="mt-1 text-xs text-texto-suave">{nota}</p>}
    </div>
  );
}

export default function PantallaConversor() {
  const [esSolido, setEsSolido] = useGuardado("derivapp-conversor-solido", esBooleano, false);
  const [volumenTexto, setVolumenTexto] = useState("");
  const [concentracionTexto, setConcentracionTexto] = useState("");
  const [dosisTexto, setDosisTexto] = useState("");
  const unidad = esSolido ? "g" : "cc";

  const leido = leerNumero(volumenTexto);
  const volumenPropio = leido !== null && leido > 0 ? leido : null;
  const volumen = volumenPropio ?? EJEMPLO.volumen;
  const textoDelVolumen = `${simple(volumen)}${ESPACIO}L/ha`;
  const porcentaje = (cada100: number) =>
    esSolido ? null : `${simple(porcentajeDelCaldo(cada100), 3)}${ESPACIO}% del caldo`;

  const concentracionPropia = leerNumero(concentracionTexto);
  const concentracion = concentracionPropia ?? EJEMPLO.concentracion;
  const dosisPropia = leerNumero(dosisTexto);
  const dosis = dosisPropia ?? EJEMPLO.dosis;
  const concentracionCalculada = cada100Litros(dosis, volumen);

  return (
    <div className="space-y-4">
      <Seccion titulo="El producto es">
        <Opciones
          etiqueta="Tipo de producto"
          valor={esSolido}
          alCambiar={setEsSolido}
          opciones={[
            { valor: false, texto: "Líquido, en cc" },
            { valor: true, texto: "Sólido, en g" },
          ]}
        />
        <Campo
          titulo="Volumen de aplicación"
          unidad="L/ha"
          ejemplo="ej. 80"
          valor={volumenTexto}
          alCambiar={setVolumenTexto}
          atajos={["10", "40", "80", "100"]}
        />
      </Seccion>

      <Seccion titulo="De concentración a dosis">
        <Campo
          titulo="La etiqueta dice"
          unidad={`${unidad} cada 100 L`}
          ejemplo="ej. 200"
          valor={concentracionTexto}
          alCambiar={setConcentracionTexto}
        />
        <Conversion
          propia={volumenPropio !== null && concentracionPropia !== null}
          valor={`${simple(porHectarea(concentracion, volumen), 1)}${ESPACIO}${unidad} por hectárea`}
          porcentaje={porcentaje(concentracion)}
          nota={
            volumenPropio !== null && concentracionPropia !== null
              ? ""
              : `Ejemplo: ${simple(concentracion)}${ESPACIO}${unidad} cada 100${ESPACIO}L, aplicando ${textoDelVolumen}.`
          }
        />
      </Seccion>

      <Seccion titulo="De dosis a concentración">
        <Campo
          titulo="La receta dice"
          unidad={`${unidad} por ha`}
          ejemplo="ej. 500"
          valor={dosisTexto}
          alCambiar={setDosisTexto}
        />
        <Conversion
          propia={volumenPropio !== null && dosisPropia !== null}
          valor={`${simple(concentracionCalculada, 1)}${ESPACIO}${unidad} cada 100${ESPACIO}L`}
          porcentaje={porcentaje(concentracionCalculada)}
          nota={
            volumenPropio !== null && dosisPropia !== null
              ? ""
              : `Ejemplo: ${simple(dosis)}${ESPACIO}${unidad} por hectárea, aplicando ${textoDelVolumen}.`
          }
        />
      </Seccion>
    </div>
  );
}
