import { describe, expect, it } from "vitest";
import { esConfiguracion, esListaDePuntos, esLote } from "./guardado";

// Lo guardado en el teléfono puede venir de una versión vieja o estar roto:
// se acepta solo lo que tiene la forma esperada.

describe("validación de lo guardado", () => {
  it("un lote es una lista de puntos con latitud y longitud", () => {
    expect(esLote([{ lat: -33, lon: -60.8 }])).toBe(true);
    expect(esLote([])).toBe(true);
    expect(esLote([{ lat: "-33", lon: -60.8 }])).toBe(false);
    expect(esLote([{ lat: Number.NaN, lon: -60.8 }])).toBe(false);
    expect(esLote(null)).toBe(false);
    expect(esLote({ lat: -33, lon: -60.8 })).toBe(false);
  });

  it("un punto sensible necesita id, nombre y un tipo conocido", () => {
    const punto = { id: "a", tipo: "escuela", nombre: "Escuela", lat: -33, lon: -60.8 };
    expect(esListaDePuntos([punto])).toBe(true);
    expect(esListaDePuntos([{ ...punto, tipo: "fabrica" }])).toBe(false);
    expect(esListaDePuntos([{ ...punto, nombre: 3 }])).toBe(false);
    expect(esListaDePuntos([{ id: "a", tipo: "escuela", nombre: "Escuela" }])).toBe(false);
  });

  it("una configuración necesita un equipo conocido y números positivos", () => {
    expect(esConfiguracion({ equipo: "dron", altura: 2.5, dvm: 170 })).toBe(true);
    expect(esConfiguracion({ equipo: "tractor", altura: 2.5, dvm: 170 })).toBe(false);
    expect(esConfiguracion({ equipo: "dron", altura: 0, dvm: 170 })).toBe(false);
    expect(esConfiguracion({ equipo: "dron", altura: 2.5 })).toBe(false);
    expect(esConfiguracion(null)).toBe(false);
  });
});
