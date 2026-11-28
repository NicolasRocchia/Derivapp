import { describe, expect, it } from "vitest";
import { alcanceMostrado, configuracionInicial, dvmDeClase } from "./equipos";

describe("equipos", () => {
  it("cada equipo arranca con su altura y su gota", () => {
    expect(configuracionInicial("autopropulsado")).toEqual({ equipo: "autopropulsado", altura: 0.5, dvm: 290 });
    expect(configuracionInicial("dron")).toEqual({ equipo: "dron", altura: 2.5, dvm: 170 });
    expect(configuracionInicial("avion")).toEqual({ equipo: "avion", altura: 3, dvm: 290 });
  });

  it("el autopropulsado muestra un solo alcance", () => {
    const a = alcanceMostrado(configuracionInicial("autopropulsado"), 6, 5.7);
    expect(a.minimo.toFixed(1)).toBe("10.3");
    expect(a.maximo).toBe(a.minimo);
  });

  it("el dron muestra un rango: con la gota saliendo a 0,5 m y a su altura real", () => {
    const manana = alcanceMostrado(configuracionInicial("dron"), 6, 5.7);
    expect(manana.minimo.toFixed(1)).toBe("67.2");
    expect(manana.maximo.toFixed(1)).toBe("152.6");

    const tarde = alcanceMostrado(configuracionInicial("dron"), 13, 13);
    expect(tarde.minimo.toFixed(1)).toBe("134.8");
    expect(tarde.maximo.toFixed(1)).toBe("246.3");
  });

  it("el avión multiplica el alcance por 5", () => {
    const manana = alcanceMostrado(configuracionInicial("avion"), 6, 5.7);
    // 5 por el alcance sin redondear: 5 × 38,6663 y 5 × 79,2872.
    expect(manana.minimo.toFixed(1)).toBe("193.3");
    expect(manana.maximo).toBe(manana.minimo);
    expect(alcanceMostrado(configuracionInicial("avion"), 13, 13).minimo.toFixed(1)).toBe("396.4");
  });

  it("el alcance no tiene tope: recortarlo achicaría la zona con la que se revisan los puntos", () => {
    const config = { equipo: "avion" as const, altura: 3, dvm: dvmDeClase("muy-fina") };
    expect(alcanceMostrado(config, 13, 13).maximo).toBeGreaterThan(2500);
  });
});
