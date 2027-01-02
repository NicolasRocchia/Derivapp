import { useEffect } from "react";
import type { ReactNode } from "react";

interface Props {
  /** La app está abierta como demostración, con "?demo" en la dirección. */
  enDemostracion: boolean;
  alCerrar: () => void;
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-primario">{titulo}</h3>
      {children}
    </section>
  );
}

const LISTA = "list-disc space-y-1 pl-5";

/** Qué muestra la app, cómo lo calcula y qué no hace. Es la defensa del número. */
export default function ComoSeCalcula({ enDemostracion, alCerrar }: Props) {
  useEffect(() => {
    const alApretar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") alCerrar();
    };
    addEventListener("keydown", alApretar);
    return () => removeEventListener("keydown", alApretar);
  }, [alCerrar]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-como-se-calcula"
      className="absolute inset-0 z-[2000] overflow-y-auto bg-superficie text-sm leading-relaxed text-texto"
    >
      <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-black/10 bg-superficie px-5 py-3">
        <h2 id="titulo-como-se-calcula" className="text-lg font-semibold">
          Cómo se calcula
        </h2>
        <button
          type="button"
          onClick={alCerrar}
          // El foco entra al abrir, así el teclado y el lector de pantalla quedan adentro.
          autoFocus
          className="min-h-11 rounded-lg bg-primario px-5 text-sm font-semibold text-white active:bg-primario-oscuro"
        >
          Cerrar
        </button>
      </div>

      <div className="mx-auto max-w-xl space-y-5 px-5 pt-4 pb-10">
        <Seccion titulo="Qué muestra">
          <p>
            Para cada hora del pronóstico, Derivapp dice si las condiciones sirven para aplicar y hasta dónde
            llegaría la deriva desde tu lote.
          </p>
          <p>Es orientativa. Sirve para comparar horas y formas de aplicar, no para predecir metros exactos.</p>
        </Seccion>

        <Seccion titulo="El color de cada hora">
          <p>Cada hora toma el peor color entre estas cinco condiciones:</p>
          <ul className={LISTA}>
            <li>
              <strong>Viento:</strong> verde entre 5 y 15 km/h. Con dron o avión, entre 5 y 12. Con menos de 3
              km/h es rojo, porque en calma la deriva queda flotando.
            </li>
            <li>
              <strong>Ráfagas:</strong> amarillo con más de 20 km/h y rojo con más de 30. Con dron o avión,
              amarillo con más de 15 y rojo con más de 20.
            </li>
            <li>
              <strong>Delta T:</strong> verde entre 2 y 8 °C con viento de hasta 5 km/h, y rojo por encima de 8.
              Con más viento la gota se evapora antes: el techo verde baja a 6 °C y después a 4 °C, con 2 °C
              de amarillo antes del rojo.
            </li>
            <li>
              <strong>Inversión térmica:</strong> cuando el aire está más caliente a 80 m que a 2 m y hay poco
              viento, la deriva no se mezcla y viaja lejos. Las dos temperaturas salen del mismo modelo del
              tiempo, ICON.
            </li>
            <li>
              <strong>Precipitación:</strong> amarillo con hasta 0,5 mm entre esa hora y la anterior, y rojo
              con más.
            </li>
          </ul>
          <p>
            Además, si la zona de deriva alcanza un punto sensible que marcaste, esa hora es roja aunque el
            clima sea ideal.
          </p>
          <p>
            Lo que no se sabe nunca da verde. Si al pronóstico le falta el viento, la temperatura o la
            humedad, la hora queda en gris y nunca entra en una ventana. Si le falta la dirección del viento,
            o las ráfagas o la lluvia de la hora en curso, queda al menos en amarillo. Si falta el dato para
            descartar una inversión térmica, también, y de noche con poco viento queda en rojo. Y con un
            pronóstico de más de 3 horas, ninguna hora se muestra en verde.
          </p>
          <p>Un punto sensible dentro del lote pone la hora en rojo con cualquier viento.</p>
        </Seccion>

        <Seccion titulo="La zona de deriva">
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              <strong>Diámetro crítico.</strong> Las gotas más chicas que ese tamaño no llegan al cultivo: se
              evaporan en el camino o las sostiene la turbulencia. Crece con la altura, con el Delta T y con
              el viento.
            </li>
            <li>
              <strong>Fracción en el aire.</strong> Es la parte del caldo que está en gotas más chicas que el
              diámetro crítico. Depende del tamaño de gota que elegiste.
            </li>
            <li>
              <strong>Alcance.</strong> Es una distancia de referencia, no una medición. Los ensayos de deriva
              con pulverizadoras terrestres encuentran cerca de una milésima de la dosis a 30 m del lote, con
              gota media a 0,5 m y 15 km/h. Ese valor se escala según cuánto caldo queda en el aire y según el
              tamaño de gota, y por eso se muestra redondeado. Nunca baja de 5 m, y más allá de 2.000 m no se
              evalúa: la hora queda al menos en amarillo.
            </li>
          </ol>
          <p>
            La zona es cada borde del lote que mira hacia donde va el viento, barrido esa distancia y abierto
            en abanico. La apertura depende del equipo y de la gota: más abierta con gota fina y con dron.
            Un punto queda alcanzado si cae dentro de la zona o dentro del lote.
          </p>
          <p>
            Con calma o con inversión térmica probable no se dibuja zona, porque la deriva no tiene
            dirección. Lo mismo si el pronóstico no trae la dirección del viento.
          </p>
        </Seccion>

        <Seccion titulo="Dron y avión">
          <p>
            El alcance es aproximado, porque el modelo no calcula el aire que mueve el equipo. En dron la
            altura va de 1 a 6 m. En avión el modelo se queda corto: el alcance se calcula como el de un
            equipo terrestre a 0,5 m y se multiplica por 15, así que la altura de vuelo solo cambia el
            dibujo de costado.
          </p>
        </Seccion>

        <Seccion titulo="Lo que no hace">
          <ul className={LISTA}>
            <li>
              No distingue productos: una milésima de un herbicida hormonal no pesa igual que la de un
              fungicida.
            </li>
            <li>No ve cortinas de árboles, relieve ni construcciones.</li>
            <li>Usa el viento pronosticado a 10 m. En el lote puede ser otro: medilo antes de arrancar.</li>
            <li>
              Solo conoce los puntos sensibles que marcaste. Que el mapa no muestre nada no significa que no
              haya nada.
            </li>
            <li>
              Un punto no tiene tamaño. Marcá el borde de la escuela o de las casas que queda más cerca del
              lote, no el centro.
            </li>
            <li>
              La física está simplificada y no se calibró con ensayos propios. Sirve para comparar, no para
              certificar una distancia.
            </li>
            <li>
              No reemplaza la receta agronómica, la etiqueta del producto ni las distancias que fija la
              ordenanza.
            </li>
          </ul>
        </Seccion>

        <Seccion titulo="De dónde salen los datos">
          <ul className={LISTA}>
            <li>
              Pronóstico:{" "}
              <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="text-primario underline">
                Open-Meteo
              </a>
              .
            </li>
            <li>
              Datos de ejemplo: si el pronóstico no se puede traer, el ejemplo de Zavalla se muestra con
              cuatro días reales de noviembre de 2026 en ese lugar, según Open-Meteo. No son días seguidos:
              se eligieron para que haya de todo, y la pantalla lo avisa en cada hora. Un lote tuyo nunca
              se evalúa con datos de ejemplo.
            </li>
            <li>Imágenes satelitales: Esri.</li>
            <li>Umbrales del semáforo: los de AgroConnect, basados en trabajos de INTA EEA Oliveros.</li>
            <li>
              Puntos del ejemplo de Zavalla: colaboradores de{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="text-primario underline"
              >
                OpenStreetMap
              </a>
              .
            </li>
          </ul>
        </Seccion>

        <Seccion titulo="Tus datos">
          <p>
            El lote, los puntos y la configuración quedan guardados en tu teléfono. No hay cuentas ni
            servidor propio.
          </p>
          <p>
            Para funcionar, la app le pide el pronóstico a Open-Meteo con la ubicación del lote redondeada a
            cerca de un kilómetro (o la tuya, si pediste ir a tu ubicación y todavía no marcaste el lote), y
            las imágenes del mapa a Esri según la zona que mirás.
          </p>
        </Seccion>

        <Seccion titulo="Demostración">
          <p>
            {enDemostracion
              ? "Estás viendo la demostración: el ejemplo de Zavalla con datos de ejemplo guardados, sin pedir el pronóstico."
              : "Para mostrar la app sin depender de la red, la demostración abre el ejemplo de Zavalla con datos de ejemplo guardados. No toca tu lote ni tus puntos."}
          </p>
          {/* Es un enlace y no un botón: el modo se lee de la dirección al abrir la app. */}
          <a
            href={enDemostracion ? "/" : "/?demo"}
            className="inline-flex min-h-11 items-center rounded-lg border border-primario/30 px-4 text-sm font-semibold text-primario active:bg-primario/10"
          >
            {enDemostracion ? "Salir de la demostración" : "Abrir la demostración"}
          </a>
        </Seccion>

        <p className="border-t border-black/10 pt-3 text-xs text-texto-suave">
          Prototipo para AgroConnect. Aleph Hackathon Rosario, noviembre de 2026.
        </p>
      </div>
    </div>
  );
}
