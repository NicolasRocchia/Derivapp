import { useState } from "react";
import { caudalPorMinuto, desvioPorcentual, volumenAplicado } from "./calibracion";
import { ESPACIO, cantidad, leerNumero, simple } from "./numeros";
import { nivelDeDesvio, textoDeDesvio } from "./textos";
import { Campo, Nota, Opciones, Resultado, Seccion, esBooleano, useGuardado } from "./ui";

const MODOS = {
  terrestre: {
    ejemplo: { volumen: 80, velocidad: 18, ancho: 0.525 },
    atajos: { volumen: ["40", "60", "80", "100"], velocidad: ["12", "16", "18", "25"], ancho: ["0,35", "0,5", "0,525", "0,7"] },
    tituloDelAncho: "Entre picos",
    caudal: "Caudal de cada pico",
    ayuda: "El ancho es la distancia entre picos, por ejemplo 0,525, y el resultado es el caudal de cada pico.",
  },
  dron: {
    ejemplo: { volumen: 10, velocidad: 25, ancho: 9 },
    atajos: { volumen: ["8", "10", "15", "20"], velocidad: ["15", "20", "25", "30"], ancho: ["5", "7", "9", "11"] },
    tituloDelAncho: "Ancho de labor",
    caudal: "Caudal total del dron",
    ayuda: "El ancho es el de labor del dron, y el resultado es el caudal total de todos los picos juntos.",
  },
};

const COLOR_DEL_DESVIO = { ok: "text-ok", precaucion: "text-precaucion", no: "text-no" };

export default function PantallaCalibracion() {
  const [esDron, setEsDron] = useGuardado("derivapp-calibracion-dron", esBooleano, false);
  const [volumenTexto, setVolumenTexto] = useState("");
  const [velocidadTexto, setVelocidadTexto] = useState("");
  const [anchoTexto, setAnchoTexto] = useState("");
  const [medidoTexto, setMedidoTexto] = useState("");
  const modo = esDron ? MODOS.dron : MODOS.terrestre;

  const positivo = (texto: string) => {
    const valor = leerNumero(texto);
    return valor !== null && valor > 0 ? valor : null;
  };
  const volumenPropio = positivo(volumenTexto);
  const velocidadPropia = positivo(velocidadTexto);
  const anchoPropio = positivo(anchoTexto);
  const volumen = volumenPropio ?? modo.ejemplo.volumen;
  const velocidad = velocidadPropia ?? modo.ejemplo.velocidad;
  const ancho = anchoPropio ?? modo.ejemplo.ancho;
  const esEjemplo = volumenPropio === null || velocidadPropia === null || anchoPropio === null;

  const armado = `${simple(volumen)}${ESPACIO}L/ha, ${simple(velocidad)}${ESPACIO}km/h y ${simple(ancho, 3)}${ESPACIO}m`;
  const caudal = caudalPorMinuto(volumen, velocidad, ancho);
  const medido = esEjemplo ? null : leerNumero(medidoTexto);
  const aplicado = medido === null ? null : volumenAplicado(medido, velocidad, ancho);
  const desvio = aplicado === null ? null : desvioPorcentual(volumen, aplicado);

  return (
    <div className="space-y-4">
      <Seccion titulo="Lo que buscás">
        <Opciones
          etiqueta="Equipo"
          valor={esDron}
          alCambiar={setEsDron}
          opciones={[
            { valor: false, texto: "Terrestre" },
            { valor: true, texto: "Dron" },
          ]}
        />
        <Campo
          titulo="Volumen"
          unidad="L/ha"
          ejemplo={`ej. ${simple(modo.ejemplo.volumen)}`}
          valor={volumenTexto}
          alCambiar={setVolumenTexto}
          atajos={modo.atajos.volumen}
        />
        <Campo
          titulo="Velocidad"
          unidad="km/h"
          ejemplo={`ej. ${simple(modo.ejemplo.velocidad)}`}
          valor={velocidadTexto}
          alCambiar={setVelocidadTexto}
          atajos={modo.atajos.velocidad}
        />
        <Campo
          titulo={modo.tituloDelAncho}
          unidad="m"
          ejemplo={`ej. ${simple(modo.ejemplo.ancho, 3)}`}
          valor={anchoTexto}
          alCambiar={setAnchoTexto}
          atajos={modo.atajos.ancho}
        />
        <Nota>{modo.ayuda}</Nota>
      </Seccion>

      <Resultado titulo={esEjemplo ? `Ejemplo: ${armado}` : `Para ${armado}`} ejemplo={esEjemplo}>
        <div>
          <p className="text-xs text-texto-suave">{modo.caudal}</p>
          <p className="text-3xl font-bold tabular-nums">
            {simple(caudal)}
            {ESPACIO}L/min
          </p>
        </div>
        <p className="text-sm">En 30 segundos tenés que juntar {cantidad(caudal * 500, "cc/ha")}.</p>
      </Resultado>

      <Seccion titulo="Lo que mediste">
        {esEjemplo && (
          <Nota>Cargá primero el volumen, la velocidad y el ancho. Después medí el caudal real y acá ves cuánto te desviás.</Nota>
        )}
        <Campo titulo="Caudal medido" unidad="L/min" valor={medidoTexto} alCambiar={setMedidoTexto} deshabilitado={esEjemplo} />
        {aplicado !== null && desvio !== null && (
          <div aria-live="polite">
            <p className="text-xs text-texto-suave">Estás aplicando</p>
            <p className="text-2xl font-bold tabular-nums">
              {simple(aplicado, 1)}
              {ESPACIO}L/ha
            </p>
            <p className={`text-base font-semibold ${COLOR_DEL_DESVIO[nivelDeDesvio(desvio)]}`}>{textoDeDesvio(desvio)}</p>
          </div>
        )}
        <Nota>Hasta 5{ESPACIO}% de desvío está bien. Con más de 10{ESPACIO}% conviene revisar picos, presión o velocidad.</Nota>
      </Seccion>
    </div>
  );
}
