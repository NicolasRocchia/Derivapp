import { describe, expect, it } from "vitest";
import { calcularDeriva } from "./deriva";

// Todos los valores esperados salen de la hoja del motor. Se comparan como se
// muestran: los intermedios van sin redondear y solo se redondea al final.

describe("motor de deriva: casos de control", () => {
  // caso, altura (m), DVM (µm), viento (km/h), Delta T (°C), d_evap, d_turb, d_crit, F (%), R (m)
  const casos: [string, number, number, number, number, string, string, string, string, string][] = [
    ["referencia de las tablas", 0.5, 250, 15, 4, "57.1", "61.8", "84.2", "3.96", "30.0"],
    ["mañana, gota gruesa", 0.5, 370, 6, 5.7, "62.4", "39.1", "73.7", "0.46", "3.5"],
    ["mañana, gota media", 0.5, 290, 6, 5.7, "62.4", "39.1", "73.7", "1.36", "10.3"],
    ["mañana, gota fina", 0.5, 170, 6, 5.7, "62.4", "39.1", "73.7", "8.88", "67.2"],
    ["mañana, gota fina y botalón alto", 1.0, 170, 6, 5.7, "74.3", "39.1", "83.9", "12.75", "96.5"],
    ["mañana, dron a su altura real", 2.5, 170, 6, 5.7, "93.4", "39.1", "101.2", "20.15", "152.6"],
    ["mañana, avión antes del factor", 3.0, 290, 6, 5.7, "97.7", "39.1", "105.3", "5.11", "38.7"],
    ["tarde, gota gruesa", 0.5, 370, 13, 13, "76.7", "57.6", "95.9", "1.47", "11.2"],
    ["tarde, gota media", 0.5, 290, 13, 13, "76.7", "57.6", "95.9", "3.72", "28.2"],
    ["tarde, gota fina", 0.5, 170, 13, 13, "76.7", "57.6", "95.9", "17.81", "134.8"],
    ["tarde, gota fina y botalón alto", 1.0, 170, 13, 13, "91.3", "57.6", "107.9", "23.17", "175.4"],
    ["tarde, dron a su altura real", 2.5, 170, 13, 13, "114.7", "57.6", "128.4", "32.53", "246.3"],
    ["tarde, avión antes del factor", 3.0, 290, 13, 13, "120.1", "57.6", "133.2", "10.47", "79.3"],
    ["aire saturado", 0.5, 290, 10, 0, "0.0", "50.5", "50.5", "0.24", "1.8"],
    ["sin viento", 0.5, 290, 0, 6, "63.2", "0.0", "63.2", "0.70", "5.3"],
  ];

  it.each(casos)("%s", (_caso, altura, dvm, viento, deltaT, evap, turb, critico, fraccion, alcance) => {
    const d = calcularDeriva(altura, dvm, viento, deltaT);
    expect(d.diametroEvaporacion.toFixed(1)).toBe(evap);
    expect(d.diametroTurbulencia.toFixed(1)).toBe(turb);
    expect(d.diametroCritico.toFixed(1)).toBe(critico);
    expect((d.fraccionEnAire * 100).toFixed(2)).toBe(fraccion);
    expect(d.alcance.toFixed(1)).toBe(alcance);
  });
});

describe("motor de deriva: una palanca por vez", () => {
  // Base: botalón a 0,5 m, gota media, viento de 10 km/h y Delta T de 6 °C.
  const alcance = (altura: number, dvm: number, viento: number, deltaT: number) =>
    calcularDeriva(altura, dvm, viento, deltaT).alcance.toFixed(1);

  it("la base da 15 m", () => {
    expect(alcance(0.5, 290, 10, 6)).toBe("15.0");
  });

  it("la gota es la palanca que más pesa", () => {
    expect(alcance(0.5, 170, 10, 6)).toBe("87.6");
    expect(alcance(0.5, 370, 10, 6)).toBe("5.4");
  });

  it("subir el botalón, más viento y más Delta T alargan el alcance", () => {
    expect(alcance(1, 290, 10, 6)).toBe("22.9");
    expect(alcance(0.5, 290, 20, 6)).toBe("27.6");
    expect(alcance(0.5, 290, 10, 12)).toBe("22.9");
  });
});

describe("motor de deriva: bordes", () => {
  it("sin viento y con aire saturado no hay nada en el aire", () => {
    const d = calcularDeriva(0.5, 290, 0, 0);
    expect(d.diametroCritico).toBe(0);
    expect(d.fraccionEnAire).toBe(0);
    expect(d.alcance).toBe(0);
  });

  it("un Delta T o un viento negativos se toman como cero", () => {
    expect(calcularDeriva(0.5, 290, 10, -2).diametroEvaporacion).toBe(0);
    expect(calcularDeriva(0.5, 290, -5, 6).diametroTurbulencia).toBe(0);
  });

  it("un DVM inválido no rompe la cuenta", () => {
    expect(calcularDeriva(0.5, 0, 10, 6).alcance).toBe(0);
  });
});
