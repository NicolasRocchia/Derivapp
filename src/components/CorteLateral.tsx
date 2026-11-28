import { useEffect, useMemo, useState } from "react";
import { textoDeDistancia } from "@/components/textos";
import { tipoDePunto } from "@/components/tiposDePunto";
import { numero } from "@/lib/formato";
import { corteLateral } from "@/motor/corte";
import type { Gota } from "@/motor/corte";
import { EQUIPOS } from "@/motor/equipos";
import { distanciaASotavento } from "@/motor/geometria";
import type { HoraEnLote, PuntoSensible } from "@/motor/lote";
import type { Configuracion, Equipo, Nivel, Punto } from "@/motor/tipos";

/*
 * El lote visto de costado: el equipo a su altura, las gotas que caen y las que se
 * van con el viento. El eje horizontal es logarítmico, para que entren en el mismo
 * dibujo la gota que cae a medio metro y la escuela que está a trescientos.
 */

interface Props {
  hora: HoraEnLote;
  config: Configuracion;
  lote: Punto[];
  puntos: PuntoSensible[];
}

// Medidas del dibujo, en unidades del viewBox.
const ANCHO = 360;
const ALTO = 300;
const X_BORDE = 58;
const X_FIN = 348;
// Arriba a la izquierda queda libre: ahí flota el botón que alterna mapa y corte.
const Y_ARRIBA = 60;
const Y_SUELO = 250;
const DISTANCIA_MAXIMA = 600;

const TRAZO: Record<Nivel, string> = { ok: "stroke-ok", precaucion: "stroke-precaucion", no: "stroke-no" };
const RELLENO: Record<Nivel, string> = { ok: "fill-ok", precaucion: "fill-precaucion", no: "fill-no" };

// Azul para la gota que cae y terracota para la que se va. Van como clases enteras:
// Tailwind no genera las que se arman por partes.
const COLOR_DE_GOTA = {
  cae: { trazo: "stroke-gota", relleno: "fill-gota" },
  seVa: { trazo: "stroke-acento", relleno: "fill-acento" },
};

const metros = (m: number) => `${numero(m, m < 10 ? 1 : 0)} m`;

function useSinMovimiento(): boolean {
  const consulta = "(prefers-reduced-motion: reduce)";
  const [sinMovimiento, setSinMovimiento] = useState(() => matchMedia(consulta).matches);
  useEffect(() => {
    const medio = matchMedia(consulta);
    const actualizar = () => setSinMovimiento(medio.matches);
    medio.addEventListener("change", actualizar);
    return () => medio.removeEventListener("change", actualizar);
  }, []);
  return sinMovimiento;
}

/** El equipo, dibujado a la izquierda del borde del lote, con el pico en (X_BORDE, y). */
function DibujoDeEquipo({ equipo, y }: { equipo: Equipo; y: number }) {
  if (equipo === "dron") {
    return (
      <g className="fill-texto stroke-texto" strokeLinecap="round">
        <line x1={X_BORDE - 34} y1={y - 12} x2={X_BORDE - 6} y2={y - 12} strokeWidth="2" />
        <ellipse cx={X_BORDE - 34} cy={y - 15} rx="11" ry="1.8" stroke="none" />
        <ellipse cx={X_BORDE - 6} cy={y - 15} rx="11" ry="1.8" stroke="none" />
        <rect x={X_BORDE - 28} y={y - 12} width="16" height="7" rx="2" stroke="none" />
        <line x1={X_BORDE - 20} y1={y - 5} x2={X_BORDE} y2={y} strokeWidth="1.5" />
      </g>
    );
  }
  if (equipo === "avion") {
    return (
      <g className="fill-texto stroke-texto" strokeLinecap="round">
        <ellipse cx={X_BORDE - 24} cy={y - 12} rx="22" ry="5" stroke="none" />
        <path d={`M${X_BORDE - 46} ${y - 12} l-6 -11 h7 l7 9z`} stroke="none" />
        <line x1={X_BORDE - 36} y1={y - 5} x2={X_BORDE} y2={y - 5} strokeWidth="2.5" />
        <line x1={X_BORDE - 3} y1={y - 5} x2={X_BORDE} y2={y} strokeWidth="1.5" />
      </g>
    );
  }
  // Autopropulsado: rueda, tanque con cabina y el botalón saliendo a la altura elegida.
  const techo = Math.max(y - 14, Y_SUELO - 74);
  return (
    <g className="fill-texto stroke-texto" strokeLinecap="round">
      <line x1={X_BORDE - 39} y1={techo + 4} x2={X_BORDE - 39} y2={y - 4} strokeWidth="3" />
      <rect x={X_BORDE - 52} y={techo} width="26" height={Y_SUELO - 16 - techo} rx="5" stroke="none" />
      <rect x={X_BORDE - 47} y={techo + 5} width="12" height="9" rx="2" className="fill-cielo" stroke="none" />
      <circle cx={X_BORDE - 39} cy={Y_SUELO - 11} r="11" stroke="none" />
      <circle cx={X_BORDE - 39} cy={Y_SUELO - 11} r="4" className="fill-cielo" stroke="none" />
      <line x1={X_BORDE - 39} y1={y - 4} x2={X_BORDE} y2={y - 4} strokeWidth="3" />
      <line x1={X_BORDE - 1} y1={y - 4} x2={X_BORDE} y2={y} strokeWidth="1.5" />
    </g>
  );
}

export default function CorteLateral({ hora, config, lote, puntos }: Props) {
  const sinMovimiento = useSinMovimiento();
  const { clima, semaforo, rumboDeriva, apertura, alcance } = hora.evaluacion;

  const corte = useMemo(
    () => corteLateral(config, clima.viento, semaforo.deltaT),
    [config, clima.viento, semaforo.deltaT],
  );

  // Cada punto sensible, con la distancia a la que queda en la dirección de la deriva.
  const marcas = useMemo(
    () =>
      puntos.flatMap((punto) => {
        const distancia = distanciaASotavento(punto, lote, rumboDeriva, apertura);
        return distancia !== null && distancia > 0 ? [{ punto, distancia }] : [];
      }),
    [puntos, lote, rumboDeriva, apertura],
  );

  const caidas = corte.gotas.flatMap((g) => (g.distancia === null ? [] : [g.distancia]));
  const masCercano = Math.min(...marcas.map((m) => m.distancia));
  const distanciaDelEje = Math.min(
    DISTANCIA_MAXIMA,
    Math.max(
      10,
      (alcance?.maximo ?? 0) * 1.5,
      ...caidas.map((c) => c * 2),
      Number.isFinite(masCercano) ? masCercano * 1.4 : 0,
    ),
  );
  const alturaDelEje = Math.max(1.2, config.altura * 1.35);

  const fx = (x: number) =>
    X_BORDE + ((X_FIN - X_BORDE) * Math.log(1 + x / 0.5)) / Math.log(1 + distanciaDelEje / 0.5);
  const fz = (z: number) => Y_SUELO - ((Y_SUELO - Y_ARRIBA) * z) / alturaDelEje;
  const yDelPico = fz(config.altura);

  const marcasDelEje: number[] = [];
  for (const valor of [1, 2, 5, 10, 20, 50, 100, 200, 500]) {
    const anterior = marcasDelEje[marcasDelEje.length - 1];
    if (valor <= distanciaDelEje && (anterior === undefined || fx(valor) - fx(anterior) >= 30)) {
      marcasDelEje.push(valor);
    }
  }

  /** El camino de una gota en pantalla. Las que no caen siguen de largo, flotando. */
  const camino = (gota: Gota, orden: number): string => {
    const tramo = gota.recorrido.map((p) => [fx(p.x), fz(p.z)] as const);
    if (tramo.length === 0) tramo.push([X_BORDE, yDelPico]);
    if (!gota.cae) {
      const [xInicio, yInicio] = tramo[tramo.length - 1];
      const pasos = 16;
      for (let i = 1; i <= pasos; i++) {
        const s = i / pasos;
        const x = xInicio + (X_FIN + 16 - xInicio) * s;
        const y = yInicio + 5 * Math.sin(s * 9 + orden * 2) - 14 * s + 10 * Math.min(1, s * 4);
        tramo.push([x, Math.min(y, Y_SUELO - 6)]);
      }
    }
    return tramo.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  };

  if (semaforo.sinDatos) {
    return (
      <div className="absolute inset-0 grid place-items-center bg-cielo px-8 text-center text-sm text-texto-suave">
        El pronóstico no trae datos para esta hora, así que no hay corte que dibujar.
      </div>
    );
  }

  const radio = (diametro: number) => Math.min(7, Math.max(2, 1.6 + diametro / 110));
  const caen = corte.gotas.filter((g) => g.cae);
  const seVan = corte.gotas.filter((g) => !g.cae);
  const lista = (gotas: Gota[]) =>
    gotas
      .map((g) => numero(g.diametro))
      .join(", ")
      .replace(/, ([^,]*)$/, " y $1");

  return (
    <div className="absolute inset-0 flex flex-col bg-cielo">
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        className="min-h-0 w-full flex-1"
        role="img"
        aria-label={`Corte lateral: ${EQUIPOS[config.equipo].nombre} a ${numero(config.altura, 1)} m. Las gotas de menos de unos ${numero(Math.round(corte.critico / 5) * 5)} micrones no llegan al cultivo.`}
      >
        {/* Viento */}
        <g className="fill-texto-suave stroke-texto-suave">
          <text x={X_FIN - 40} y="26" fontSize="11" textAnchor="end" stroke="none">
            {semaforo.calma ? "Calma" : `Viento de ${numero(clima.viento, clima.viento < 10 ? 1 : 0)} km/h`}
          </text>
          <line x1={X_FIN - 34} y1="22" x2={X_FIN - 8} y2="22" strokeWidth="2" strokeLinecap="round" />
          <path d={`M${X_FIN} 22 l-9 -5 v10z`} stroke="none" />
        </g>

        {/* Suelo: el lote a la izquierda del borde y lo de afuera a la derecha */}
        <rect x="0" y={Y_SUELO} width={ANCHO} height="7" className="fill-cultivo" />
        <rect x="0" y={Y_SUELO} width={X_BORDE} height="7" className="fill-primario" />
        <line
          x1={X_BORDE}
          y1={Y_SUELO - 4}
          x2={X_BORDE}
          y2={Y_SUELO + 11}
          className="stroke-texto"
          strokeWidth="1.5"
        />
        <text x={X_BORDE - 4} y={Y_SUELO + 20} fontSize="9" textAnchor="end" className="fill-texto-suave">
          lote
        </text>

        {/* Eje de distancias */}
        {marcasDelEje.map((valor) => (
          <g key={valor}>
            <line
              x1={fx(valor)}
              y1={Y_SUELO + 7}
              x2={fx(valor)}
              y2={Y_SUELO + 11}
              className="stroke-texto-suave"
              strokeWidth="1"
            />
            <text x={fx(valor)} y={Y_SUELO + 21} fontSize="9" textAnchor="middle" className="fill-texto-suave">
              {valor}
            </text>
          </g>
        ))}
        <text x={X_FIN} y={Y_SUELO + 36} fontSize="9" textAnchor="end" className="fill-texto-suave">
          metros desde el borde del lote
        </text>

        {/* Hasta dónde llega la zona */}
        {alcance && (
          <g>
            {alcance.maximo > alcance.minimo && (
              <line
                x1={fx(alcance.maximo)}
                y1={Y_ARRIBA + 12}
                x2={fx(alcance.maximo)}
                y2={Y_SUELO}
                className={TRAZO[hora.color]}
                strokeWidth="1"
                strokeDasharray="2 4"
              />
            )}
            <line
              x1={fx(alcance.minimo)}
              y1={Y_ARRIBA + 12}
              x2={fx(alcance.minimo)}
              y2={Y_SUELO}
              className={TRAZO[hora.color]}
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text
              x={Math.min(fx(alcance.maximo), X_FIN - 2)}
              y={Y_ARRIBA + 6}
              fontSize="10"
              fontWeight="600"
              textAnchor="end"
              className={RELLENO[hora.color]}
            >
              alcance: {textoDeDistancia(alcance)}
            </text>
          </g>
        )}

        {/* Puntos sensibles a sotavento */}
        {marcas
          .filter((m) => m.distancia <= distanciaDelEje)
          .map(({ punto, distancia }) => {
            const alcanzado = hora.alcanzados.includes(punto);
            const x = fx(distancia);
            return (
              <g key={punto.id}>
                <title>{`${punto.nombre}, a ${metros(distancia)}`}</title>
                <circle
                  cx={x}
                  cy={Y_SUELO - 10}
                  r="9"
                  className={`stroke-superficie ${alcanzado ? "fill-no" : "fill-primario"}`}
                  strokeWidth="1.5"
                />
                <path
                  d={tipoDePunto(punto.tipo).trazo}
                  transform={`translate(${x - 6} ${Y_SUELO - 16}) scale(0.5)`}
                  className="fill-superficie"
                  fillRule="evenodd"
                />
                <text
                  x={Math.min(x, X_FIN - 2)}
                  y={Y_SUELO - 24}
                  fontSize="9"
                  fontWeight="600"
                  textAnchor={x > X_FIN - 40 ? "end" : "middle"}
                  className={alcanzado ? "fill-no" : "fill-texto"}
                >
                  {metros(distancia)}
                </text>
              </g>
            );
          })}

        {/* Altura del pico */}
        <line
          x1={X_BORDE}
          y1={yDelPico}
          x2={X_BORDE}
          y2={Y_SUELO - 4}
          className="stroke-texto-suave"
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        <text x={X_BORDE + 5} y={yDelPico - 6} fontSize="10" fontWeight="600" className="fill-texto">
          {numero(config.altura, 1)} m
        </text>
        <DibujoDeEquipo equipo={config.equipo} y={yDelPico} />

        {/* Las gotas. La clave reinicia la animación cuando cambia la hora o el equipo. */}
        <g key={`${clima.hora}-${config.equipo}-${config.altura}-${config.dvm}`}>
          {corte.gotas.map((gota, i) => {
            const trazo = camino(gota, i);
            const duracion = gota.cae ? Math.min(3.2, Math.max(1.1, (gota.tiempo ?? 1) * 1.6)) : 4.6;
            const color = gota.cae ? COLOR_DE_GOTA.cae : COLOR_DE_GOTA.seVa;
            return (
              <g key={gota.diametro}>
                <path
                  d={trazo}
                  fill="none"
                  className={color.trazo}
                  strokeWidth="1"
                  strokeDasharray="1 4"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                {sinMovimiento ? (
                  <circle
                    cx={gota.cae ? fx(gota.distancia ?? 0) : X_FIN - 20 - i * 12}
                    cy={gota.cae ? Y_SUELO - radio(gota.diametro) : yDelPico - 10}
                    r={radio(gota.diametro)}
                    className={color.relleno}
                  />
                ) : (
                  <circle r={radio(gota.diametro)} className={color.relleno}>
                    <animateMotion dur={`${duracion}s`} begin={`${i * 0.35}s`} repeatCount="indefinite" path={trazo} />
                    {!gota.cae && (
                      <animate
                        attributeName="opacity"
                        values="1;1;0"
                        keyTimes="0;0.65;1"
                        dur={`${duracion}s`}
                        begin={`${i * 0.35}s`}
                        repeatCount="indefinite"
                      />
                    )}
                  </circle>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      <div className="space-y-0.5 bg-superficie/80 px-4 py-2 text-xs leading-snug">
        {caen.length > 0 && (
          <p>
            <span className="mr-1.5 inline-block size-2 rounded-full bg-gota align-middle" />
            Caen: las de {lista(caen)} µm, a menos de {metros(Math.max(...caidas))}.
          </p>
        )}
        {seVan.length > 0 && (
          <p>
            <span className="mr-1.5 inline-block size-2 rounded-full bg-acento align-middle" />
            No llegan: las de {lista(seVan)} µm. {semaforo.calma ? "Quedan flotando." : "Se van con el viento."}
          </p>
        )}
      </div>
    </div>
  );
}
