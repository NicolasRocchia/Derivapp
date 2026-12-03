import { useEffect, useMemo, useState } from "react";
import { litros } from "@/components/textos";
import { numero } from "@/lib/formato";
import { calcularAlcance } from "@/motor/alcance";
import { alternativas, nube } from "@/motor/corte";
import type { Gota } from "@/motor/corte";
import { EQUIPOS } from "@/motor/equipos";
import { evaluarHora } from "@/motor/hora";
import type { HoraEvaluada } from "@/motor/hora";
import type { PuntoSensible } from "@/motor/lote";
import type { Configuracion, Equipo, Nivel, Punto } from "@/motor/tipos";
import { distanciaALaZona, distanciaASotavento } from "@/motor/zona";

/*
 * El lote visto de costado: el equipo a su altura, las gotas que caen y las que se van con el
 * viento. Es un dibujo: el alcance y lo que alcanza salen del motor, no de esta simulación.
 */

interface Props {
  hora: HoraEvaluada;
  config: Configuracion;
  lote: Punto[];
  puntos: PuntoSensible[];
}

const ANCHO = 360;
const ALTO = 290;
const X_BORDE = 58;
const X_FIN = 348;
// Arriba a la izquierda queda libre: ahí flota el botón que alterna mapa y corte.
const Y_ARRIBA = 60;
const Y_SUELO = 226;
const DISTANCIA_MAXIMA = 600;

const TRAZO: Record<Nivel, string> = {
  ok: "stroke-ok",
  precaucion: "stroke-precaucion",
  "sin-datos": "stroke-texto-suave",
  no: "stroke-no",
};
const RELLENO: Record<Nivel, string> = {
  ok: "fill-ok",
  precaucion: "fill-precaucion",
  "sin-datos": "fill-texto-suave",
  no: "fill-no",
};
const PUNTO: Record<Nivel, string> = {
  ok: "border-ok",
  precaucion: "border-precaucion",
  "sin-datos": "border-texto-suave",
  no: "border-no",
};

// Van como clases enteras: Tailwind no genera las que se arman por partes.
const COLOR_DE_GOTA = {
  cae: { trazo: "stroke-gota", relleno: "fill-gota" },
  seVa: { trazo: "stroke-acento", relleno: "fill-acento" },
};

const metros = (m: number) => `${numero(m, m < 10 ? 1 : 0)} m`;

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
  if (equipo === "mochila") {
    const cabeza = Y_SUELO - 62;
    return (
      <g className="fill-texto stroke-texto" strokeLinecap="round">
        <circle cx={X_BORDE - 34} cy={cabeza} r="6" stroke="none" />
        <line x1={X_BORDE - 34} y1={cabeza + 6} x2={X_BORDE - 34} y2={Y_SUELO - 24} strokeWidth="4" />
        <line x1={X_BORDE - 34} y1={Y_SUELO - 24} x2={X_BORDE - 40} y2={Y_SUELO} strokeWidth="3" />
        <line x1={X_BORDE - 34} y1={Y_SUELO - 24} x2={X_BORDE - 28} y2={Y_SUELO} strokeWidth="3" />
        <rect x={X_BORDE - 47} y={cabeza + 8} width="10" height="20" rx="3" stroke="none" />
        <line x1={X_BORDE - 34} y1={cabeza + 14} x2={X_BORDE} y2={y} strokeWidth="2" />
      </g>
    );
  }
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

interface Opcion {
  etiqueta: string;
  perdida: number;
  alcance: number;
  /** El punto del que se habla: el que sigue alcanzado o, si ya no, el que estaba más cerca. */
  punto: string | null;
  sigueAlcanzado: boolean;
  margen: number;
}

export default function CorteLateral({ hora, config, lote, puntos }: Props) {
  const sinMovimiento = useSinMovimiento();
  const { clima, semaforo, rumboDeriva, fraccionPerdida } = hora;
  const viento = clima.viento ?? 0;
  const deltaT = semaforo.deltaT ?? 0;
  const perdida = fraccionPerdida ?? 0;
  const alcance = hora.alcance?.metros ?? null;
  const sinDatos = fraccionPerdida === null;

  const gotas = useMemo(
    () => (sinDatos ? [] : nube(config.altura, viento, deltaT, perdida)),
    [sinDatos, config.altura, viento, deltaT, perdida],
  );

  // Cada alternativa se evalúa con el motor entero: comparar solo metros redondeados podría
  // dar por libre un punto que la zona todavía toca.
  const opciones = useMemo<Opcion[]>(() => {
    if (sinDatos || clima.temperatura === null || clima.humedad === null) return [];
    const masCercano = hora.alcanzados[0];
    return alternativas(config).map(({ etiqueta, config: otra }) => {
      const evaluada = evaluarHora(clima, otra, lote, puntos);
      const sigue = masCercano ? evaluada.alcanzados[0] : undefined;
      const alcanceDeOtra = calcularAlcance(otra.equipo, otra.gota, otra.altura, viento, clima.temperatura!, clima.humedad!).metros;
      // El margen se mide hasta la zona de la alternativa, que se abre en abanico: restar
      // metros de alcance lo daría por cero a un punto que quedó al costado.
      const hastaLaZona = masCercano ? distanciaALaZona(lote, evaluada.zona ?? [], masCercano.punto) : null;
      return {
        etiqueta,
        perdida: evaluada.fraccionPerdida ?? 0,
        alcance: alcanceDeOtra,
        punto: sigue?.punto.nombre ?? masCercano?.punto.nombre ?? null,
        sigueAlcanzado: sigue !== undefined,
        margen: masCercano ? (hastaLaZona ?? Math.max(0, masCercano.distancia - alcanceDeOtra)) : 0,
      };
    });
  }, [sinDatos, clima, config, lote, puntos, viento, hora.alcanzados]);

  const marcas = useMemo(() => {
    if (lote.length < 3 || rumboDeriva === null) return [];
    return puntos.flatMap((punto) => {
      const alcanzado = hora.alcanzados.find((a) => a.punto.id === punto.id);
      const distancia = alcanzado?.distancia ?? distanciaASotavento(lote, punto, rumboDeriva);
      return distancia !== null && distancia > 0 ? [{ punto, distancia, alcanzado: alcanzado !== undefined }] : [];
    });
  }, [lote, puntos, rumboDeriva, hora.alcanzados]);

  if (sinDatos) {
    return (
      <div className="absolute inset-0 grid place-items-center bg-cielo px-8 text-center text-sm text-texto-suave">
        El pronóstico no trae datos para esta hora, así que no hay corte que dibujar.
      </div>
    );
  }

  const caidas = gotas.flatMap((g) => (g.distancia === null ? [] : [g.distancia]));
  const masCercana = marcas.length > 0 ? Math.min(...marcas.map((m) => m.distancia)) : 0;
  const distanciaDelEje = Math.min(
    DISTANCIA_MAXIMA,
    Math.max(10, (alcance ?? 0) * 1.5, masCercana * 1.4, ...caidas.map((c) => c * 2)),
  );
  const alturaDelEje = Math.max(1.2, config.altura * 1.35);

  // Las gotas caen a pocos metros y el alcance llega a cientos: el primer tramo del eje se
  // estira para que las caídas se vean, y después de // la escala cambia.
  const ordenadas = [...caidas].sort((a, b) => a - b);
  const lejana = ordenadas.length > 0 ? ordenadas[Math.floor((ordenadas.length - 1) * 0.85)] : 0;
  const finCercano = [1, 2, 3, 5, 10, 15, 20, 30, 50].find((v) => v >= lejana * 1.15) ?? 50;
  const partido = distanciaDelEje > finCercano * 2.5;
  const anchoCercano = partido ? (X_FIN - X_BORDE) * 0.4 : 0;
  const xCorte = X_BORDE + anchoCercano;
  const fx = (x: number) => {
    if (!partido) return X_BORDE + ((X_FIN - X_BORDE) * x) / distanciaDelEje;
    if (x <= finCercano) return X_BORDE + (anchoCercano * x) / finCercano;
    return xCorte + ((X_FIN - xCorte) * (x - finCercano)) / (distanciaDelEje - finCercano);
  };
  const fz = (z: number) => Y_SUELO - ((Y_SUELO - Y_ARRIBA) * z) / alturaDelEje;
  const yDelPico = fz(config.altura);

  const paso = (tramo: number, lugar: number) =>
    [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200].find((v) => (tramo / v) * 30 <= lugar) ?? 500;
  const marcasDelEje: number[] = [];
  const pasoCercano = paso(partido ? finCercano : distanciaDelEje, partido ? anchoCercano : X_FIN - X_BORDE);
  for (let v = pasoCercano; v <= (partido ? finCercano : distanciaDelEje) + 1e-9; v += pasoCercano) marcasDelEje.push(v);
  if (partido) {
    const pasoLejano = paso(distanciaDelEje - finCercano, X_FIN - xCorte);
    for (let v = Math.ceil((finCercano + 1e-9) / pasoLejano) * pasoLejano; v <= distanciaDelEje + 1e-9; v += pasoLejano) {
      if (fx(v) - xCorte >= 24) marcasDelEje.push(v);
    }
  }

  /** El camino de una gota en pantalla. Las que no caen siguen de largo, flotando. */
  const camino = (gota: Gota, orden: number): string => {
    const tramo = gota.recorrido.map((p) => [fx(p.x), fz(p.z)] as const);
    if (tramo.length === 0) tramo.push([X_BORDE, yDelPico]);
    if (!gota.cae) {
      const [xInicio, yInicio] = tramo[tramo.length - 1];
      for (let i = 1; i <= 16; i++) {
        const s = i / 16;
        const x = xInicio + (X_FIN + 16 - xInicio) * s;
        const y = yInicio + 5 * Math.sin(s * 9 + orden * 2) - 14 * s + 10 * Math.min(1, s * 4);
        tramo.push([x, Math.min(y, Y_SUELO - 6)]);
      }
    }
    return tramo.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  };
  const radio = (diametro: number) => Math.min(5.5, Math.max(1.8, 1.2 + diametro / 130));
  const inicio = (i: number) => `${(((i * 7) % 20) * 0.15).toFixed(2)}s`;

  const mejor = [...opciones].sort((a, b) => a.alcance - b.alcance)[0];
  const xDelAlcance = alcance === null ? 0 : fx(Math.min(alcance, distanciaDelEje));

  let xAnterior = -1000;
  let elevada = false;
  const etiquetas = marcas
    .filter((m) => m.distancia <= distanciaDelEje)
    .sort((a, b) => a.distancia - b.distancia)
    .map((marca) => {
      const x = fx(marca.distancia);
      elevada = x - xAnterior < 84 && !elevada;
      xAnterior = x;
      return { ...marca, x, elevada };
    });

  return (
    <div className="absolute inset-0 flex flex-col overflow-y-auto bg-cielo">
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        className="min-h-36 w-full flex-1"
        role="img"
        aria-label={`Corte lateral: ${EQUIPOS[config.equipo].nombre} a ${metros(config.altura)}. De cada 100 L de caldo, ${litros(perdida)} L no llegan al cultivo.`}
      >
        <g className="fill-texto-suave stroke-texto-suave">
          <text x={X_FIN - 40} y="26" fontSize="12" textAnchor="end" stroke="none">
            {semaforo.calma ? "Calma" : `Viento de ${numero(viento, viento < 10 ? 1 : 0)} km/h`}
          </text>
          <line x1={X_FIN - 34} y1="22" x2={X_FIN - 8} y2="22" strokeWidth="2" strokeLinecap="round" />
          <path d={`M${X_FIN} 22 l-9 -5 v10z`} stroke="none" />
        </g>

        <rect x="0" y={Y_SUELO} width={ANCHO} height="7" className="fill-cultivo" />
        <rect x="0" y={Y_SUELO} width={X_BORDE} height="7" className="fill-primario" />
        <line x1={X_BORDE} y1={Y_SUELO - 4} x2={X_BORDE} y2={Y_SUELO + 11} className="stroke-texto" strokeWidth="1.5" />
        <text x={X_BORDE - 4} y={Y_SUELO + 21} fontSize="11" textAnchor="end" className="fill-texto-suave">
          lote
        </text>

        {marcasDelEje.map((valor) => (
          <g key={valor}>
            <line x1={fx(valor)} y1={Y_SUELO + 7} x2={fx(valor)} y2={Y_SUELO + 11} className="stroke-texto-suave" strokeWidth="1" />
            <text x={fx(valor)} y={Y_SUELO + 22} fontSize="11" textAnchor="middle" className="fill-texto-suave">
              {numero(valor, 1)}
            </text>
          </g>
        ))}
        {partido && (
          <g>
            <rect x={xCorte - 4} y={Y_SUELO - 3} width="8" height="13" className="fill-cielo" />
            <path
              d={`M${xCorte - 5} ${Y_SUELO + 10} l4 -13 M${xCorte + 1} ${Y_SUELO + 10} l4 -13`}
              className="stroke-texto"
              strokeWidth="1.5"
              fill="none"
            />
          </g>
        )}

        {alcance !== null && (
          <g>
            {mejor && mejor.alcance < alcance && (
              <g>
                <line
                  x1={fx(mejor.alcance)}
                  y1={Y_ARRIBA + 30}
                  x2={fx(mejor.alcance)}
                  y2={Y_SUELO}
                  className="stroke-texto"
                  strokeWidth="1.5"
                  strokeDasharray="2 4"
                />
                <text
                  x={fx(mejor.alcance) - 4}
                  y={Y_ARRIBA + 26}
                  fontSize="11"
                  fontWeight="600"
                  textAnchor="end"
                  className="fill-texto"
                >
                  {mejor.etiqueta.toLowerCase()}: {metros(mejor.alcance)}
                </text>
              </g>
            )}
            <line
              x1={xDelAlcance}
              y1={Y_ARRIBA + 12}
              x2={xDelAlcance}
              y2={Y_SUELO}
              className={TRAZO[hora.color]}
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text
              x={Math.min(xDelAlcance, X_FIN - 2)}
              y={Y_ARRIBA + 6}
              fontSize="12"
              fontWeight="600"
              textAnchor="end"
              className={RELLENO[hora.color]}
            >
              alcance estimado: {metros(alcance)}
            </text>
          </g>
        )}

        {etiquetas.map(({ punto, distancia, alcanzado, x, elevada: arriba }) => {
          const ancla = x > X_FIN - 50 ? "end" : x < X_BORDE + 50 ? "start" : "middle";
          const yEtiqueta = Y_SUELO + (arriba ? 52 : 38);
          const nombre = punto.nombre.length > 16 ? `${punto.nombre.slice(0, 15)}…` : punto.nombre;
          return (
            <g key={punto.id}>
              <line
                x1={x}
                y1={Y_SUELO + 7}
                x2={x}
                y2={yEtiqueta - 11}
                className={alcanzado ? "stroke-no" : "stroke-primario"}
                strokeWidth="1"
              />
              <circle
                cx={x}
                cy={Y_SUELO - 10}
                r="8"
                className={`stroke-superficie ${alcanzado ? "fill-no" : "fill-primario"}`}
                strokeWidth="1.5"
              />
              <text
                x={ancla === "end" ? Math.min(x + 8, X_FIN) : ancla === "start" ? x - 8 : x}
                y={yEtiqueta}
                fontSize="11"
                fontWeight="600"
                textAnchor={ancla}
                className={`stroke-cielo ${alcanzado ? "fill-no" : "fill-texto"}`}
                strokeWidth="3"
                paintOrder="stroke"
              >
                {nombre} · {metros(distancia)}
              </text>
            </g>
          );
        })}

        <line
          x1={X_BORDE}
          y1={yDelPico}
          x2={X_BORDE}
          y2={Y_SUELO - 4}
          className="stroke-texto-suave"
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        <text x={X_BORDE + 5} y={yDelPico - 6} fontSize="12" fontWeight="600" className="fill-texto">
          {metros(config.altura)}
        </text>
        <DibujoDeEquipo equipo={config.equipo} y={yDelPico} />

        {/* La clave reinicia la animación cuando cambia la hora o el equipo. */}
        <g key={`${clima.hora}-${config.equipo}-${config.altura}-${config.gota}`}>
          {gotas.map((gota, i) => {
            const trazo = camino(gota, i);
            const duracion = gota.cae ? Math.min(3.2, Math.max(1.1, (gota.tiempo ?? 1) * 1.6)) : 4.6;
            const color = gota.cae ? COLOR_DE_GOTA.cae : COLOR_DE_GOTA.seVa;
            return (
              <g key={i}>
                <path
                  d={trazo}
                  fill="none"
                  className={color.trazo}
                  strokeWidth="1"
                  strokeDasharray="1 4"
                  strokeLinecap="round"
                  opacity={gota.cae ? 0.25 : 0.75}
                />
                {sinMovimiento ? (
                  <circle
                    cx={gota.cae ? fx(gota.distancia ?? 0) : X_FIN - 8 - (gotas.length - i) * 9}
                    cy={gota.cae ? Y_SUELO - radio(gota.diametro) : yDelPico - 10}
                    r={radio(gota.diametro)}
                    className={color.relleno}
                  />
                ) : (
                  <circle r={radio(gota.diametro)} className={color.relleno}>
                    <animateMotion dur={`${duracion}s`} begin={inicio(i)} repeatCount="indefinite" path={trazo} />
                    {!gota.cae && (
                      <animate
                        attributeName="opacity"
                        values="1;1;0"
                        keyTimes="0;0.65;1"
                        dur={`${duracion}s`}
                        begin={inicio(i)}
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

      <div className="shrink-0 space-y-1 bg-superficie/80 px-4 py-2 text-xs leading-snug">
        <p className="text-sm">
          De cada 100 L de caldo, <b>{litros(perdida)}&nbsp;L</b> no llegan al cultivo.
        </p>
        <div className="h-2 overflow-hidden rounded-full bg-gota/20">
          <div className="h-full rounded-full bg-acento" style={{ width: `${Math.max(1.5, Math.min(100, perdida * 100))}%` }} />
        </div>
        {opciones.map((opcion) => (
          <p key={opcion.etiqueta}>
            <span className="mr-1.5 inline-block size-2 rounded-full bg-texto-suave align-middle" />
            {opcion.etiqueta}: <b>{litros(opcion.perdida)}&nbsp;L</b>
            {alcance !== null ? `, alcance de ${metros(opcion.alcance)}.` : "."}
            {opcion.punto &&
              (opcion.sigueAlcanzado ? (
                <b className="text-no"> La estimación todavía alcanza {opcion.punto}.</b>
              ) : (
                ` Quedaría a ${metros(opcion.margen)} de ${opcion.punto}${opcion.margen < 10 ? ": casi sin margen." : "."}`
              ))}
          </p>
        ))}
        <p className="text-texto-suave">
          <span className="mr-1 inline-block size-2 rounded-full bg-gota align-middle" />
          caen
          <span className="mr-1 ml-3 inline-block size-2 rounded-full bg-acento align-middle" />
          {semaforo.calma ? "quedan flotando" : "se van con el viento y siguen más allá del dibujo"}. Cada gota son{" "}
          {numero(100 / Math.max(1, gotas.length), 1)}&nbsp;L de cada 100.
        </p>
        {alcance !== null && (
          <p className="text-texto-suave">
            <span className={`mr-1.5 inline-block w-4 border-t-2 border-dashed align-middle ${PUNTO[hora.color]}`} />
            Alcance: <b>{metros(alcance)}</b>, hasta donde llega cerca de una milésima de la dosis. Distancias en metros
            desde el borde del lote.{partido ? " Después de // cambia la escala." : ""}
          </p>
        )}
      </div>
    </div>
  );
}
