import { puntoEnPoligono, zonaDeDeriva } from "./geometria";
import type { EvaluacionHora } from "./hora";
import { peor } from "./tipos";
import type { Nivel, Punto } from "./tipos";

export type TipoPunto = "escuela" | "casas" | "agua" | "otro";

export interface PuntoSensible extends Punto {
  id: string;
  tipo: TipoPunto;
  nombre: string;
}

/** Una hora mirada desde un lote: la zona que dibuja y lo que esa zona alcanza. */
export interface HoraEnLote {
  evaluacion: EvaluacionHora;
  /** Zona que se dibuja firme. Null si a esa hora no hay zona. */
  zona: Punto[] | null;
  /** Zona del alcance máximo, solo cuando el equipo da un rango. */
  zonaMaxima: Punto[] | null;
  alcanzados: PuntoSensible[];
  /** Puntos a los que llega solo el alcance máximo. */
  alcanzadosSoloMaximo: PuntoSensible[];
  /** El peor nivel entre el clima y lo que la zona alcanza. */
  color: Nivel;
}

export function evaluarHoraEnLote(
  evaluacion: EvaluacionHora,
  lote: Punto[],
  puntos: PuntoSensible[],
): HoraEnLote {
  const { alcance, rumboDeriva, apertura, semaforo } = evaluacion;
  if (alcance === null || lote.length < 3) {
    return {
      evaluacion,
      zona: null,
      zonaMaxima: null,
      alcanzados: [],
      alcanzadosSoloMaximo: [],
      color: semaforo.nivel,
    };
  }

  const zona = zonaDeDeriva(lote, alcance.minimo, rumboDeriva, apertura);
  const hayRango = alcance.maximo > alcance.minimo;
  const zonaMaxima = hayRango ? zonaDeDeriva(lote, alcance.maximo, rumboDeriva, apertura) : null;

  const alcanzados = puntos.filter((p) => puntoEnPoligono(p, zona));
  const alcanzadosSoloMaximo = zonaMaxima
    ? puntos.filter((p) => !alcanzados.includes(p) && puntoEnPoligono(p, zonaMaxima))
    : [];

  const porLote: Nivel = alcanzados.length > 0 ? "no" : alcanzadosSoloMaximo.length > 0 ? "precaucion" : "ok";

  return {
    evaluacion,
    zona,
    zonaMaxima,
    alcanzados,
    alcanzadosSoloMaximo,
    color: peor(semaforo.nivel, porLote),
  };
}
