import { describe, expect, it } from "vitest";
import { redondearMetros, textoDeConfiguracion, textoDeDistancia } from "./textos";

describe("textos del panel", () => {
  it("los metros se redondean para no aparentar una precisión que el modelo no tiene", () => {
    expect(redondearMetros(6.4)).toBe(6);
    expect(redondearMetros(10.3)).toBe(10);
    expect(redondearMetros(67.2)).toBe(65);
    expect(redondearMetros(68)).toBe(70);
    expect(redondearMetros(152.6)).toBe(150);
    expect(redondearMetros(2640)).toBe(2600);
  });

  it("la distancia se escribe como un valor o como un rango, siempre con «unos»", () => {
    expect(textoDeDistancia({ minimo: 68, maximo: 68 })).toBe("unos 70 m");
    expect(textoDeDistancia({ minimo: 47.6, maximo: 118.3 })).toBe("entre unos 50 y 120 m");
    expect(textoDeDistancia({ minimo: 0.6, maximo: 0.6 })).toBe("menos de 1 m");
    expect(textoDeDistancia({ minimo: 0.4, maximo: 21 })).toBe("hasta unos 20 m");
    expect(textoDeDistancia({ minimo: 2640, maximo: 2640 })).toBe("unos 2.600 m");
  });

  // Entre la altura y su unidad va un espacio que no se parte, para que no queden en dos renglones.
  it("la configuración se resume en una línea", () => {
    expect(textoDeConfiguracion({ equipo: "autopropulsado", altura: 0.5, dvm: 290 })).toBe(
      "Autopropulsado · 0,5 m · gota media",
    );
    expect(textoDeConfiguracion({ equipo: "dron", altura: 2.5, dvm: 170 })).toBe("Dron · 2,5 m · gota fina");
  });

  it("avisa cuando el aplicador movió la altura o la gota", () => {
    expect(textoDeConfiguracion({ equipo: "autopropulsado", altura: 1, dvm: 170 })).toBe(
      "Autopropulsado (personalizado) · 1 m · gota fina",
    );
  });
});
