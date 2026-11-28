import { describe, expect, it } from "vitest";
import { configuracionInicial } from "./equipos";
import { desplazar } from "./geometria";
import { evaluarHora } from "./hora";
import type { EvaluacionHora } from "./hora";
import { evaluarHoraEnLote } from "./lote";
import type { PuntoSensible } from "./lote";
import type { HoraClima, Punto } from "./tipos";

const esquina: Punto = { lat: -33.02, lon: -60.88 };
const lote: Punto[] = [
  esquina,
  desplazar(esquina, 200, 90),
  desplazar(desplazar(esquina, 200, 90), 200, 0),
  desplazar(esquina, 200, 0),
];
// Una escuela 60 m al sur del lote.
const escuela: PuntoSensible = {
  id: "escuela",
  tipo: "escuela",
  nombre: "Escuela",
  ...desplazar(desplazar(esquina, 100, 90), 60, 180),
};

const manana: HoraClima = {
  hora: "2026-11-29T08:00",
  viento: 6,
  direccion: 0,
  rafagas: 15,
  temperatura: 24,
  humedad: 58,
  temperatura80: 22.8,
  lluvia: 0,
  esDeDia: true,
};

const hora = (cambios: Partial<EvaluacionHora>): EvaluacionHora => ({
  ...evaluarHora(manana, configuracionInicial("autopropulsado")),
  ...cambios,
});

describe("una hora mirada desde el lote", () => {
  it("es roja si la zona alcanza un punto sensible, aunque el clima sea ideal", () => {
    const h = evaluarHoraEnLote(hora({ alcance: { minimo: 100, maximo: 100 }, rumboDeriva: 180 }), lote, [escuela]);
    expect(h.evaluacion.semaforo.nivel).toBe("ok");
    expect(h.alcanzados).toEqual([escuela]);
    expect(h.color).toBe("no");
  });

  it("es verde si la deriva va para el otro lado", () => {
    const h = evaluarHoraEnLote(hora({ alcance: { minimo: 100, maximo: 100 }, rumboDeriva: 0 }), lote, [escuela]);
    expect(h.alcanzados).toEqual([]);
    expect(h.color).toBe("ok");
  });

  it("es verde si el alcance no llega", () => {
    const h = evaluarHoraEnLote(hora({ alcance: { minimo: 30, maximo: 30 }, rumboDeriva: 180 }), lote, [escuela]);
    expect(h.color).toBe("ok");
    expect(h.zonaMaxima).toBeNull();
  });

  it("es amarilla si solo llega el alcance máximo del rango", () => {
    const h = evaluarHoraEnLote(hora({ alcance: { minimo: 30, maximo: 100 }, rumboDeriva: 180 }), lote, [escuela]);
    expect(h.alcanzados).toEqual([]);
    expect(h.alcanzadosSoloMaximo).toEqual([escuela]);
    expect(h.color).toBe("precaucion");
  });

  it("sin zona, el color es el del clima", () => {
    const h = evaluarHoraEnLote(hora({ alcance: null }), lote, [escuela]);
    expect(h.zona).toBeNull();
    expect(h.color).toBe("ok");
  });

  it("un punto a 2.300 m se alcanza si el modelo da más de eso: no hay tope que lo esconda", () => {
    // El caso que encontró el red-team: avión a 6 m con gota muy fina en una hora verde.
    // El modelo da unos 2.600 m, y con el tope viejo de 2.000 m este punto quedaba afuera.
    const lejos: PuntoSensible = {
      id: "lejos",
      tipo: "escuela",
      nombre: "Escuela lejana",
      ...desplazar(desplazar(esquina, 100, 90), 2300, 180),
    };
    const verde = { ...manana, viento: 10, temperatura: 19, humedad: 68, temperatura80: 18 };
    const evaluacion = evaluarHora(verde, { equipo: "avion", altura: 6, dvm: 85 });

    expect(evaluacion.semaforo.nivel).toBe("ok");
    expect(evaluacion.alcance?.minimo).toBeGreaterThan(2300);
    const h = evaluarHoraEnLote(evaluacion, lote, [lejos]);
    expect(h.alcanzados).toEqual([lejos]);
    expect(h.color).toBe("no");
  });

  it("el clima manda cuando es peor que el lote", () => {
    const tarde = evaluarHora(
      { ...manana, viento: 13, rafagas: 29, temperatura: 32, humedad: 26 },
      configuracionInicial("autopropulsado"),
    );
    expect(evaluarHoraEnLote({ ...tarde, rumboDeriva: 0 }, lote, [escuela]).color).toBe("no");
  });
});
