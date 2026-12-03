import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ALCANCE_MAXIMO_METROS,
  PISO_METROS,
  calcularAlcance,
  deltaTDelAlcance,
  fraccionPerdida,
} from "./alcance";
import type { ClaseGota, Equipo } from "./tipos";

interface Caso {
  equipo: number;
  boquilla: number;
  altura: number;
  viento: number;
  temperatura: number;
  humedad: number;
  alcance: number;
}

// Los vectores de control de AgroConnect, copiados de la app Android con los mismos números de enum.
const EQUIPO: Record<number, Equipo> = { 1: "autopropulsado", 2: "dron", 3: "mochila", 4: "avion" };
const GOTA: Record<number, ClaseGota> = { 1: "fina", 2: "media", 3: "gruesa", 4: "muy-gruesa", 5: "extra-gruesa" };
const { casos } = JSON.parse(readFileSync(new URL("./datosDePrueba/alcance_r2.json", import.meta.url), "utf-8")) as {
  casos: Caso[];
};

describe("alcance fraccion-r2", () => {
  it("coincide con todos los vectores de control de AgroConnect", () => {
    expect(casos.length).toBeGreaterThan(2000);
    const fallas = casos.filter((c) => {
      const { metros } = calcularAlcance(EQUIPO[c.equipo], GOTA[c.boquilla], c.altura, c.viento, c.temperatura, c.humedad);
      return !Number.isFinite(metros) || !Number.isFinite(c.alcance) || Math.abs(metros - c.alcance) >= 0.001;
    });
    expect(fallas).toEqual([]);
  });

  it("vale 30 m en el punto de referencia: gota media a 0,5 m, 15 km/h y Delta T de 4 °C", () => {
    const humedad = 64.367;
    expect(deltaTDelAlcance(15, humedad)).toBeCloseTo(4, 2);
    expect(calcularAlcance("autopropulsado", "media", 0.5, 15, 15, humedad).metros).toBeCloseTo(30, 0);
  });

  it.each<[ClaseGota, number, number]>([
    ["fina", 15, 95.0],
    ["media", 15, 38.0],
    ["media", 5, 19.6],
    ["gruesa", 15, 19.0],
    ["extra-gruesa", 15, 5.7],
  ])("terrestre con gota %s a %d km/h, 25 °C y 50 %% llega a unos %d m", (gota, viento, esperado) => {
    expect(calcularAlcance("autopropulsado", gota, 0.5, viento, 25, 50).metros).toBeCloseTo(esperado, 0);
  });

  it("crece con el viento, con la altura y con gota más fina", () => {
    const a = (gota: ClaseGota, altura: number, viento: number) =>
      calcularAlcance("autopropulsado", gota, altura, viento, 25, 50).metros;
    expect(a("media", 0.5, 20)).toBeGreaterThan(a("media", 0.5, 10));
    expect(a("media", 1.5, 10)).toBeGreaterThan(a("media", 0.5, 10));
    expect(a("fina", 0.5, 10)).toBeGreaterThan(a("media", 0.5, 10));
  });

  it("nunca baja de 5 m, y más allá de 2.000 m se recorta y lo avisa", () => {
    const chico = calcularAlcance("mochila", "extra-gruesa", 0.2, 1, 10, 95);
    expect(chico.metros).toBe(PISO_METROS);
    expect(chico.recortado).toBe(false);

    const grande = calcularAlcance("avion", "fina", 3, 40, 38, 10);
    expect(grande.metros).toBe(ALCANCE_MAXIMO_METROS);
    expect(grande.recortado).toBe(true);
  });

  it("en avión no depende de la altura: es 15 veces el terrestre a 0,5 m", () => {
    const terrestre = calcularAlcance("autopropulsado", "media", 0.5, 10, 25, 50).metros;
    for (const altura of [2, 3, 6]) {
      const avion = calcularAlcance("avion", "media", altura, 10, 25, 50);
      expect(avion.metros).toBeCloseTo(terrestre * 15, 6);
      expect(avion.alturaEfectiva).toBeNull();
    }
  });

  it("una altura fuera del rango del equipo se lleva al borde y lo avisa", () => {
    const alto = calcularAlcance("autopropulsado", "media", 5, 10, 25, 50);
    expect(alto.alturaEfectiva).toBe(3);
    expect(alto.alturaAjustada).toBe(true);
    expect(alto.metros).toBe(calcularAlcance("autopropulsado", "media", 3, 10, 25, 50).metros);
    expect(calcularAlcance("dron", "fina", 3, 10, 25, 50).alturaAjustada).toBe(false);
  });

  it("dron y avión son aproximados; terrestre y mochila no", () => {
    expect(calcularAlcance("dron", "fina", 3, 10, 25, 50).aproximado).toBe(true);
    expect(calcularAlcance("avion", "fina", 3, 10, 25, 50).aproximado).toBe(true);
    expect(calcularAlcance("autopropulsado", "media", 0.5, 10, 25, 50).aproximado).toBe(false);
    expect(calcularAlcance("mochila", "gruesa", 0.3, 10, 25, 50).aproximado).toBe(false);
  });
});

describe("fracción que no llega al cultivo", () => {
  it("se mueve en la misma proporción que el alcance", () => {
    const fraccion = (gota: ClaseGota) => fraccionPerdida("autopropulsado", gota, 0.5, 10, 25, 50);
    const alcance = (gota: ClaseGota) => calcularAlcance("autopropulsado", gota, 0.5, 10, 25, 50).metros;
    expect(fraccion("media") / fraccion("gruesa")).toBeCloseTo(alcance("media") / alcance("gruesa"), 6);
  });

  it("nunca pasa del total", () => {
    expect(fraccionPerdida("dron", "fina", 6, 40, 38, 10)).toBeLessThanOrEqual(1);
  });

  it("en avión, como el alcance, no depende de la altura", () => {
    expect(fraccionPerdida("avion", "fina", 2, 10, 25, 50)).toBe(fraccionPerdida("avion", "fina", 6, 10, 25, 50));
  });
});
