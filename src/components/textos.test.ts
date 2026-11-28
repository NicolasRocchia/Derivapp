import { describe, expect, it } from "vitest";
import { textoDeConfiguracion, textoDeDistancia } from "./textos";

describe("textos del panel", () => {
  it("la distancia se escribe como un valor o como un rango", () => {
    expect(textoDeDistancia({ minimo: 67.2, maximo: 67.2 })).toBe("67 m");
    expect(textoDeDistancia({ minimo: 47.6, maximo: 118.3 })).toBe("entre 48 y 118 m");
    expect(textoDeDistancia({ minimo: 0.6, maximo: 0.6 })).toBe("menos de 1 m");
  });

  it("la configuración se resume en una línea", () => {
    expect(textoDeConfiguracion({ equipo: "autopropulsado", altura: 0.5, dvm: 290 })).toBe(
      "Autopropulsado · 0,5 m · gota media",
    );
    expect(textoDeConfiguracion({ equipo: "dron", altura: 2.5, dvm: 170 })).toBe("Dron · 2,5 m · gota fina");
  });

  it("avisa cuando el aplicador movió la altura o la gota", () => {
    expect(textoDeConfiguracion({ equipo: "autopropulsado", altura: 1, dvm: 170 })).toBe(
      "Autopropulsado (personalizado) · 1 m · gota fina",
    );
  });
});
