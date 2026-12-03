import { describe, expect, it } from "vitest";
import { calcularAlcance, fraccionPerdida } from "./alcance";
import { alternativas, normalInversa, nube, simularGota, velocidadDeCaida, vientoEnAltura } from "./corte";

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

describe("corte lateral: la nube de gotas", () => {
  it.each([
    [0.5, 0],
    [0.025, -1.959964],
    [0.975, 1.959964],
    [0.001, -3.090232],
  ])("la inversa de la normal en %d da %d", (parte, esperado) => {
    expect(normalInversa(parte)).toBeCloseTo(esperado, 5);
  });

  it.each([
    [0.064, 3],
    [0.005, 0],
    [0.3, 15],
  ])("con %d del caldo perdido se van %d de las 50 gotas", (perdida, seVan) => {
    const gotas = nube(0.5, 24, 4.6, perdida);
    expect(gotas).toHaveLength(50);
    expect(gotas.filter((g) => !g.cae)).toHaveLength(seVan);
  });

  it("va de la gota más grande a la más chica, y las que se van son las últimas", () => {
    const gotas = nube(0.5, 24, 4.6, 0.064);
    expect(gotas[0].diametro).toBeGreaterThan(gotas[10].diametro);
    expect(gotas.slice(0, 47).every((g) => g.cae)).toBe(true);
    expect(gotas.slice(47).every((g) => g.recorrido.length === 0)).toBe(true);
  });

  it("las gotas que caen más lejos son las más chicas", () => {
    const gotas = nube(1, 12, 5, 0.05);
    expect(gotas[40].distancia!).toBeGreaterThan(gotas[5].distancia!);
  });
});

describe("corte lateral: las alternativas", () => {
  const clima = { viento: 12, temperatura: 26, humedad: 45 };
  const perdida = (gota: "media" | "gruesa", altura: number) =>
    fraccionPerdida("autopropulsado", gota, altura, clima.viento, clima.temperatura, clima.humedad);
  const alcance = (gota: "media" | "gruesa", altura: number) =>
    calcularAlcance("autopropulsado", gota, altura, clima.viento, clima.temperatura, clima.humedad).metros;

  it("son una gota más gruesa y menos altura, y las dos pierden menos", () => {
    const opciones = alternativas({ equipo: "autopropulsado", altura: 0.8, gota: "media" });
    expect(opciones.map((o) => o.etiqueta)).toEqual(["Con gota gruesa", "Bajando a 0,6 m"]);
    for (const { config } of opciones) {
      expect(perdida(config.gota as "media" | "gruesa", config.altura)).toBeLessThan(perdida("media", 0.8));
      expect(alcance(config.gota as "media" | "gruesa", config.altura)).toBeLessThan(alcance("media", 0.8));
    }
  });

  it("en el mínimo de altura y con la gota más gruesa no hay alternativas", () => {
    expect(alternativas({ equipo: "autopropulsado", altura: 0.3, gota: "extra-gruesa" })).toEqual([]);
  });

  it("el avión no ofrece bajar la altura", () => {
    expect(alternativas({ equipo: "avion", altura: 3, gota: "media" }).map((o) => o.etiqueta)).toEqual(["Con gota gruesa"]);
  });

  it("el dron baja de a un metro", () => {
    expect(alternativas({ equipo: "dron", altura: 3, gota: "extra-gruesa" }).map((o) => o.config.altura)).toEqual([2]);
  });
});
