import { describe, expect, it } from "vitest";
import type { Nivel } from "./tipos";
import { mejorVentana } from "./ventana";

// v = verde, a = amarillo, g = gris, r = rojo. Una letra por hora.
const NIVEL: Record<string, Nivel> = { v: "ok", a: "precaucion", g: "sin-datos", r: "no" };
const horas = (texto: string): Nivel[] => [...texto].map((letra) => NIVEL[letra]);

describe("mejor ventana", () => {
  it("es el bloque más largo de horas verdes seguidas", () => {
    expect(mejorVentana(horas("rrvvvrrvvvvrr"))).toEqual({ desde: 7, hasta: 11, nivel: "ok" });
  });

  it("a igual largo gana el más cercano", () => {
    expect(mejorVentana(horas("vvrrvv"))).toEqual({ desde: 0, hasta: 2, nivel: "ok" });
  });

  it("una hora verde suelta no alcanza: se ofrece el mejor bloque sin rojas", () => {
    expect(mejorVentana(horas("rravarr"))).toEqual({ desde: 2, hasta: 5, nivel: "precaucion" });
  });

  it("un bloque verde de dos horas le gana a uno amarillo más largo", () => {
    expect(mejorVentana(horas("aaaarvvr"))).toEqual({ desde: 5, hasta: 7, nivel: "ok" });
  });

  it("sin dos horas seguidas que sirvan no hay ventana", () => {
    expect(mejorVentana(horas("rvrarvr"))).toBeNull();
    expect(mejorVentana(horas("rrrr"))).toBeNull();
    expect(mejorVentana([])).toBeNull();
  });

  it("una hora gris corta la ventana: no se sabe qué pasa en ella", () => {
    expect(mejorVentana(horas("vgv"))).toBeNull();
    expect(mejorVentana(horas("agaa"))).toEqual({ desde: 2, hasta: 4, nivel: "precaucion" });
    expect(mejorVentana(horas("vvgvvv"))).toEqual({ desde: 3, hasta: 6, nivel: "ok" });
  });
});
