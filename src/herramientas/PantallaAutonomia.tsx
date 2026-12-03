import { useState } from "react";
import { cargasDeVuelo, planDeVuelo } from "./autonomia";
import { ESPACIO, leerNumero, simple } from "./numeros";
import { cargasPorVuelo, duracion, litros } from "./textos";
import { BotonSecundario, Campo, Dato, Nota, Resultado, Seccion, esTexto, useGuardado } from "./ui";

const EJEMPLO = { tanque: 40, bateria: 10, velocidad: 25, ancho: 9, hectareas: 50, volumen: 10 };

export default function PantallaAutonomia() {
  const [tanqueTexto, setTanqueTexto] = useGuardado("derivapp-autonomia-tanque", esTexto, "");
  const [bateriaTexto, setBateriaTexto] = useGuardado("derivapp-autonomia-bateria", esTexto, "");
  const [velocidadTexto, setVelocidadTexto] = useGuardado("derivapp-autonomia-velocidad", esTexto, "");
  const [anchoTexto, setAnchoTexto] = useGuardado("derivapp-autonomia-ancho", esTexto, "");
  const [hectareasTexto, setHectareasTexto] = useState("");
  const [volumenTexto, setVolumenTexto] = useState("");

  const delDron = [tanqueTexto, bateriaTexto, velocidadTexto, anchoTexto].map(leerNumero);
  const dronPropio = delDron.every((valor) => valor !== null);
  const [abierto, setAbierto] = useState(!dronPropio);
  const [tanque, bateria, velocidad, ancho] = dronPropio
    ? (delDron as number[])
    : [EJEMPLO.tanque, EJEMPLO.bateria, EJEMPLO.velocidad, EJEMPLO.ancho];

  const hectareasPropias = leerNumero(hectareasTexto);
  const volumenPropio = leerNumero(volumenTexto);
  const hectareas = hectareasPropias ?? EJEMPLO.hectareas;
  const volumen = volumenPropio ?? EJEMPLO.volumen;
  const esEjemplo = !(dronPropio && hectareasPropias !== null && volumenPropio !== null);

  const resumenDelDron = dronPropio
    ? `Tanque de ${simple(tanque)}${ESPACIO}L · ${simple(bateria)}${ESPACIO}min por batería · ${simple(velocidad)}${ESPACIO}km/h · ${simple(ancho)}${ESPACIO}m de ancho`
    : "Cargá el tanque, la batería, la velocidad y el ancho. Quedan guardados.";
  const trabajo = `${simple(hectareas)}${ESPACIO}ha a ${simple(volumen)}${ESPACIO}L/ha`;
  const plan = planDeVuelo(tanque, volumen, velocidad, ancho, bateria, hectareas);
  const porVuelo = plan ? `${simple(plan.hectareasPorVuelo)}${ESPACIO}ha por vuelo completo` : "";

  return (
    <div className="space-y-4">
      <Seccion
        titulo="Tu dron"
        accion={<BotonSecundario onClick={() => setAbierto(!abierto)}>{abierto ? "Listo" : "Cambiar"}</BotonSecundario>}
      >
        {abierto ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Campo titulo="Tanque" unidad="L" ejemplo="ej. 40" valor={tanqueTexto} alCambiar={setTanqueTexto} />
              <Campo titulo="Vuelo por batería" unidad="min" ejemplo="ej. 10" valor={bateriaTexto} alCambiar={setBateriaTexto} />
              <Campo titulo="Velocidad" unidad="km/h" ejemplo="ej. 25" valor={velocidadTexto} alCambiar={setVelocidadTexto} />
              <Campo titulo="Ancho de labor" unidad="m" ejemplo="ej. 9" valor={anchoTexto} alCambiar={setAnchoTexto} />
            </div>
            <Nota>Quedan guardados para la próxima vez.</Nota>
          </>
        ) : (
          <p className="text-sm">{resumenDelDron}</p>
        )}
      </Seccion>

      <Seccion titulo="El trabajo de hoy">
        <Campo
          titulo="Superficie"
          unidad="ha"
          ejemplo="ej. 50"
          valor={hectareasTexto}
          alCambiar={setHectareasTexto}
          atajos={["10", "20", "50", "100"]}
        />
        <Campo
          titulo="Volumen"
          unidad="L/ha"
          ejemplo="ej. 10"
          valor={volumenTexto}
          alCambiar={setVolumenTexto}
          atajos={["8", "10", "15", "20"]}
        />
      </Seccion>

      {plan && (
        <Resultado titulo={esEjemplo ? `Ejemplo: ${trabajo}` : `Tu trabajo: ${trabajo}`} ejemplo={esEjemplo}>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-texto-suave">Hacen falta</p>
              <p className="text-2xl font-bold">{plan.vuelos === 1 ? "1 vuelo" : `${plan.vuelos} vuelos`}</p>
            </div>
            <div>
              <p className="text-xs text-texto-suave">Tiempo aplicando</p>
              <p className="text-2xl font-bold">{duracion(plan.minutosDeVuelo)}</p>
            </div>
          </div>
          <p className="text-sm font-medium">{cargasPorVuelo(cargasDeVuelo(tanque, volumen, plan))}</p>
          <p className="text-sm">
            {plan.limita === "tanque" ? `El tanque limita la cobertura a ${porVuelo}.` : `La batería limita la cobertura a ${porVuelo}.`}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Dato etiqueta="Un tanque cubre" valor={`${simple(plan.hectareasPorTanque)}${ESPACIO}ha`} />
            <Dato etiqueta="Una batería cubre" valor={`${simple(plan.hectareasPorBateria)}${ESPACIO}ha`} />
            <Dato etiqueta="Rendimiento en vuelo" valor={`${simple(plan.hectareasPorHora, 1)}${ESPACIO}ha/h`} />
            <Dato etiqueta="Caldo total" valor={litros(plan.litrosTotales)} />
          </div>
          {esEjemplo && (
            <Nota>
              {dronPropio
                ? "Es un ejemplo con tu dron. Cargá la superficie y el volumen para ver tu trabajo."
                : "Es un ejemplo con un dron de referencia. Cargá el tuyo para ver tu resultado."}
            </Nota>
          )}
          <Nota>
            Es un cálculo teórico: no cuenta los giros, los traslados hasta el punto de recarga ni la reserva de batería. En el
            lote vas a necesitar algo más.
          </Nota>
        </Resultado>
      )}
    </div>
  );
}
