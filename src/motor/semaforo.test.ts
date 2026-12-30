import { describe, expect, it } from "vitest";
import {
  evaluarCondiciones,
  inversionTermica,
  nivelDeltaT,
  nivelLluvia,
  nivelRafagas,
  nivelViento,
} from "./semaforo";
import type { HoraClima } from "./tipos";

// El borde pertenece siempre al nivel más favorable.

describe("viento", () => {
  it("autopropulsado: verde de 5 a 15, amarillo hasta 20", () => {
    expect(nivelViento(2.9, false)).toBe("no");
    expect(nivelViento(3, false)).toBe("precaucion");
    expect(nivelViento(4.9, false)).toBe("precaucion");
    expect(nivelViento(5, false)).toBe("ok");
    expect(nivelViento(15, false)).toBe("ok");
    expect(nivelViento(15.1, false)).toBe("precaucion");
    expect(nivelViento(20, false)).toBe("precaucion");
    expect(nivelViento(20.1, false)).toBe("no");
  });

  it("dron y avión: verde de 5 a 12, amarillo hasta 15", () => {
    expect(nivelViento(12, true)).toBe("ok");
    expect(nivelViento(12.1, true)).toBe("precaucion");
    expect(nivelViento(15, true)).toBe("precaucion");
    expect(nivelViento(15.1, true)).toBe("no");
  });
});

describe("ráfagas", () => {
  it("en autopropulsado: amarillo desde 20 y rojo desde 30", () => {
    expect(nivelRafagas(20, false)).toBe("ok");
    expect(nivelRafagas(20.1, false)).toBe("precaucion");
    expect(nivelRafagas(30, false)).toBe("precaucion");
    expect(nivelRafagas(30.1, false)).toBe("no");
    expect(nivelRafagas(80, false)).toBe("no");
  });

  it("en dron y avión: amarillo desde 15 y rojo desde 20", () => {
    expect(nivelRafagas(15, true)).toBe("ok");
    expect(nivelRafagas(20, true)).toBe("precaucion");
    expect(nivelRafagas(20.1, true)).toBe("no");
  });
});

describe("datos que faltan", () => {
  it("un dato que falta nunca da verde", () => {
    expect(nivelRafagas(null, false)).toBe("precaucion");
    expect(nivelRafagas(null, true)).toBe("precaucion");
    expect(nivelLluvia(null)).toBe("precaucion");
    expect(inversionTermica(null, true, 2)).toBe("sin-dato");
  });
});

describe("Delta T", () => {
  it("con viento de hasta 5 km/h: verde de 2 a 8 y rojo por encima, sin franja amarilla", () => {
    expect(nivelDeltaT(1.9, 4)).toBe("precaucion");
    expect(nivelDeltaT(2, 4)).toBe("ok");
    expect(nivelDeltaT(8, 5)).toBe("ok");
    expect(nivelDeltaT(8.1, 5)).toBe("no");
    expect(nivelDeltaT(10, 5)).toBe("no");
    expect(nivelDeltaT(9, null)).toBe("no");
  });

  it("con viento de 5 a 10 km/h los cortes bajan a 6 y 8", () => {
    expect(nivelDeltaT(6, 6)).toBe("ok");
    expect(nivelDeltaT(8, 10)).toBe("precaucion");
    expect(nivelDeltaT(8.1, 10)).toBe("no");
  });

  it("con viento de más de 10 km/h bajan a 4 y 6", () => {
    expect(nivelDeltaT(4, 11)).toBe("ok");
    expect(nivelDeltaT(6, 11)).toBe("precaucion");
    expect(nivelDeltaT(6.1, 11)).toBe("no");
  });
});

describe("lluvia", () => {
  it("hasta 0,5 mm es amarillo y más es rojo", () => {
    expect(nivelLluvia(0)).toBe("ok");
    expect(nivelLluvia(0.5)).toBe("precaucion");
    expect(nivelLluvia(0.6)).toBe("no");
  });
});

describe("inversión térmica", () => {
  it("probable: de noche, con más de 0,5 °C de gradiente y viento menor que 8", () => {
    expect(inversionTermica(0.6, false, 7)).toBe("probable");
    expect(inversionTermica(0.6, false, 8)).toBe("posible");
    expect(inversionTermica(0.5, false, 7)).toBe("posible");
  });

  it("posible: de noche con gradiente positivo y viento menor que 12, o de día con gradiente marcado", () => {
    expect(inversionTermica(0.1, false, 11)).toBe("posible");
    expect(inversionTermica(0.1, false, 12)).toBe("ninguna");
    expect(inversionTermica(0.6, true, 7)).toBe("posible");
    expect(inversionTermica(0.6, true, 8)).toBe("ninguna");
  });

  it("sin el dato, de noche y con viento menor que 8 no se puede descartar", () => {
    expect(inversionTermica(null, false, 7.9)).toBe("sin-descartar");
    expect(inversionTermica(null, false, 8)).toBe("sin-dato");
    expect(inversionTermica(null, true, 5)).toBe("sin-dato");
    expect(inversionTermica(null, false, null)).toBe("sin-dato");
  });

  it("con aire más frío arriba no hay inversión", () => {
    expect(inversionTermica(-1, false, 2)).toBe("ninguna");
  });
});

describe("condiciones de una hora", () => {
  const base: HoraClima = {
    hora: "2026-11-29T08:00",
    viento: 6,
    direccion: 0,
    rafagas: 15,
    rafagasParcial: false,
    temperatura: 24,
    humedad: 58,
    gradiente: -1.2,
    lluvia: 0,
    lluviaParcial: false,
    esDeDia: true,
  };

  it("una mañana fresca con viento suave es verde", () => {
    const s = evaluarCondiciones(base, false);
    expect(s.nivel).toBe("ok");
    expect(s.deltaT?.toFixed(2)).toBe("5.68");
    expect(s.inversion).toBe("ninguna");
    expect(s.calma).toBe(false);
    expect(s.motivos.map((m) => m.variable)).toEqual(["viento", "rafagas", "deltaT", "lluvia", "inversion"]);
  });

  it("igual que AgroConnect: 30 °C, 40 % y viento de 5 km/h da rojo por Delta T de 9,6", () => {
    const s = evaluarCondiciones({ ...base, viento: 5, rafagas: 12, temperatura: 30, humedad: 40 }, false);
    expect(s.deltaT?.toFixed(1)).toBe("9.6");
    expect(s.nivel).toBe("no");
  });

  it("igual que AgroConnect: 25 °C, 50 % y viento de 8 km/h queda en amarillo por Delta T de 7", () => {
    const s = evaluarCondiciones({ ...base, viento: 8, rafagas: 12, temperatura: 25, humedad: 50 }, false);
    expect(s.deltaT?.toFixed(1)).toBe("7.0");
    expect(s.nivel).toBe("precaucion");
  });

  it("una tarde de calor es roja por el Delta T", () => {
    const s = evaluarCondiciones({ ...base, viento: 13, rafagas: 29, temperatura: 32, humedad: 26 }, false);
    expect(s.nivel).toBe("no");
    expect(s.motivos.find((m) => m.variable === "deltaT")?.nivel).toBe("no");
    expect(s.motivos.find((m) => m.variable === "rafagas")?.nivel).toBe("precaucion");
  });

  it("la hora toma el peor nivel de sus variables", () => {
    expect(evaluarCondiciones({ ...base, rafagas: 25 }, false).nivel).toBe("precaucion");
    expect(evaluarCondiciones({ ...base, rafagas: 25 }, true).nivel).toBe("no");
    expect(evaluarCondiciones({ ...base, lluvia: 2 }, false).nivel).toBe("no");
  });

  it("la calma es roja aunque el resto esté bien", () => {
    const s = evaluarCondiciones({ ...base, viento: 2, rafagas: 4 }, false);
    expect(s.nivel).toBe("no");
    expect(s.calma).toBe(true);
  });

  it("una hora ideal pero sin ráfagas, lluvia o gradiente queda amarilla, no verde", () => {
    expect(evaluarCondiciones({ ...base, rafagas: null }, false).nivel).toBe("precaucion");
    expect(evaluarCondiciones({ ...base, lluvia: null }, false).nivel).toBe("precaucion");
    const sinGradiente = evaluarCondiciones({ ...base, gradiente: null }, false);
    expect(sinGradiente.nivel).toBe("precaucion");
    expect(sinGradiente.inversion).toBe("sin-dato");
  });

  it("sin gradiente, de noche y con poco viento, la hora es roja, salvo que ya esté en gris", () => {
    const noche = { ...base, gradiente: null, esDeDia: false };
    expect(evaluarCondiciones(noche, false)).toMatchObject({ nivel: "no", inversion: "sin-descartar" });
    expect(evaluarCondiciones({ ...noche, humedad: null }, false)).toMatchObject({
      nivel: "sin-datos",
      inversion: "sin-dato",
    });
  });

  it("ráfagas de 60 km/h ponen en rojo también al autopropulsado", () => {
    expect(evaluarCondiciones({ ...base, rafagas: 60 }, false).nivel).toBe("no");
  });

  it("sin viento, temperatura o humedad la hora queda sin datos, en gris", () => {
    const s = evaluarCondiciones({ ...base, humedad: null }, false);
    expect(s.nivel).toBe("sin-datos");
    expect(s.sinDatos).toBe(true);
    expect(s.deltaT).toBeNull();
    expect(s.motivos[0]).toMatchObject({ variable: "datos", nivel: "sin-datos" });
  });

  it("un rojo conocido gana aunque falten datos", () => {
    expect(evaluarCondiciones({ ...base, humedad: null, lluvia: 3 }, false).nivel).toBe("no");
  });

  it("sin dirección del viento la hora queda al menos amarilla y lo avisa", () => {
    const s = evaluarCondiciones({ ...base, direccion: null }, false);
    expect(s.nivel).toBe("precaucion");
    expect(s.motivos.find((m) => m.variable === "direccion")?.nivel).toBe("precaucion");
  });

  it("en calma, la falta de dirección no suma aviso: ya no hay zona", () => {
    const s = evaluarCondiciones({ ...base, viento: 2, rafagas: 4, direccion: null }, false);
    expect(s.motivos.some((m) => m.variable === "direccion")).toBe(false);
  });

  it("ráfagas o lluvia que faltan en la hora siguiente dejan la hora al menos amarilla", () => {
    const rafagas = evaluarCondiciones({ ...base, rafagasParcial: true }, false);
    expect(rafagas.nivel).toBe("precaucion");
    expect(rafagas.motivos.find((m) => m.variable === "rafagas")?.texto).toContain("Falta el dato de la hora en curso.");
    expect(evaluarCondiciones({ ...base, lluviaParcial: true }, false).nivel).toBe("precaucion");
  });
});
