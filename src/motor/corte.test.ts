import { describe, expect, it } from "vitest";
import { corteLateral, simularGota, velocidadDeCaida, vientoEnAltura } from "./corte";
import { configuracionInicial } from "./equipos";

describe("corte lateral: valores de control de la hoja", () => {
  it.each([
    [50, "0.07"],
    [100, "0.25"],
    [200, "0.71"],
    [300, "1.17"],
    [500, "2.03"],
  ])("una gota de %d µm cae a %s m/s", (diametro, velocidad) => {
    expect(velocidadDeCaida(diametro).toFixed(2)).toBe(velocidad);
  });

  it.each([
    [0.5, "0.484"],
    [1, "0.604"],
    [2.5, "0.761"],
    [3, "0.793"],
  ])("a %d m de altura sopla %s del viento de 10 m", (altura, proporcion) => {
    expect(vientoEnAltura(1, altura).toFixed(3)).toBe(proporcion);
  });

  it("cerca del suelo el viento no baja de su valor a 0,1 m", () => {
    expect(vientoEnAltura(10, 0.01)).toBe(vientoEnAltura(10, 0.1));
    expect(vientoEnAltura(10, 0)).toBeGreaterThan(0);
  });
});

describe("corte lateral: recorrido de una gota", () => {
  it("una gota grande cae cerca y rápido", () => {
    const gota = simularGota(300, 0.5, 10, 6, 80);
    expect(gota.cae).toBe(true);
    expect(gota.distancia).toBeGreaterThan(0.2);
    expect(gota.distancia).toBeLessThan(1);
    expect(gota.tiempo).toBeLessThan(1);
    expect(gota.recorrido.at(-1)?.z).toBe(0);
  });

  it("una gota más chica cae más lejos que una más grande", () => {
    const grande = simularGota(300, 0.5, 10, 6, 80);
    const chica = simularGota(130, 0.5, 10, 6, 80);
    expect(chica.distancia!).toBeGreaterThan(grande.distancia!);
  });

  it("con más altura la misma gota llega más lejos", () => {
    const baja = simularGota(200, 0.5, 10, 6, 80);
    const alta = simularGota(200, 1.5, 10, 6, 80);
    expect(alta.distancia!).toBeGreaterThan(baja.distancia! * 2);
  });

  it("una gota menor que el diámetro crítico no cae", () => {
    const gota = simularGota(60, 0.5, 10, 6, 80);
    expect(gota.cae).toBe(false);
    expect(gota.distancia).toBeNull();
    expect(gota.recorrido).toEqual([]);
  });

  it("una gota que se evapora en el camino tampoco cae", () => {
    // 90 µm desde 3 m con Delta T de 13 °C: vive unos 8 s y necesitaría más para llegar.
    const gota = simularGota(90, 3, 10, 13, 50);
    expect(gota.cae).toBe(false);
    expect(gota.recorrido.length).toBeGreaterThan(1);
  });
});

describe("corte lateral: las gotas que se dibujan", () => {
  it("son cinco, de mayor a menor, y las dos más chicas no caen", () => {
    const corte = corteLateral(configuracionInicial("autopropulsado"), 6, 5.7);
    expect(corte.critico.toFixed(1)).toBe("73.7");
    expect(corte.gotas.map((g) => Math.round(g.diametro))).toEqual([580, 290, 131, 66, 44]);
    expect(corte.gotas.map((g) => g.cae)).toEqual([true, true, true, false, false]);
  });

  it("con gota fina la gota de referencia ya queda bajo el diámetro crítico", () => {
    const corte = corteLateral({ equipo: "autopropulsado", altura: 1, dvm: 170 }, 13, 13);
    // 0,45 × 170 = 76,5 µm, menos que los 107,9 µm del diámetro crítico de esa tarde.
    expect(corte.gotas.filter((g) => !g.cae)).toHaveLength(3);
  });
});
