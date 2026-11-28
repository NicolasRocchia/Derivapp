import { calcularDeriva } from "./deriva";
import { EQUIPOS, alcanceMostrado } from "./equipos";
import type { Alcance } from "./equipos";
import { evaluarCondiciones } from "./semaforo";
import type { Semaforo } from "./semaforo";
import type { Configuracion, HoraClima } from "./tipos";

/** Todo lo que se sabe de una hora antes de mirar el lote. */
export interface EvaluacionHora {
  clima: HoraClima;
  semaforo: Semaforo;
  /** Hacia dónde va la deriva, en grados desde el norte. */
  rumboDeriva: number;
  /** Cuánto se abre la zona a cada lado del eje, en grados. */
  apertura: number;
  /** Null cuando no se dibuja zona: con calma o inversión probable la deriva es difusa. */
  alcance: Alcance | null;
  /** Las gotas más chicas que este diámetro no llegan al cultivo, en micrones. */
  diametroCritico: number;
  /** Parte del caldo que está en esas gotas, de 0 a 1. */
  fraccionEnAire: number;
}

/** Con poco viento la dirección varía más, así que la zona se abre. Es un supuesto. */
export function aperturaDeZona(viento: number): number {
  if (viento >= 10) return 15;
  if (viento >= 5) return 25;
  return 40;
}

export function evaluarHora(clima: HoraClima, config: Configuracion): EvaluacionHora {
  const semaforo = evaluarCondiciones(clima, EQUIPOS[config.equipo].aereo);
  if (semaforo.sinDatos) {
    // Sin viento, temperatura ni humedad no hay nada que calcular: la hora es roja y sin zona.
    return { clima, semaforo, rumboDeriva: 0, apertura: 0, alcance: null, diametroCritico: 0, fraccionEnAire: 0 };
  }
  const deriva = calcularDeriva(config.altura, config.dvm, clima.viento, semaforo.deltaT);
  const sinZona = semaforo.calma || semaforo.inversion === "probable";

  return {
    clima,
    semaforo,
    // El pronóstico informa de dónde viene el viento: la deriva va para el otro lado.
    rumboDeriva: (clima.direccion + 180) % 360,
    apertura: aperturaDeZona(clima.viento),
    alcance: sinZona ? null : alcanceMostrado(config, clima.viento, semaforo.deltaT),
    diametroCritico: deriva.diametroCritico,
    fraccionEnAire: deriva.fraccionEnAire,
  };
}
