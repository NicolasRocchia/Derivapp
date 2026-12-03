import { describe, expect, it } from "vitest";
import type { UnidadDeDosis } from "./caldo";
import { cantidad, conUnidad, esAmbiguo, lecturaAmbigua, leerNumero, plata, simple } from "./numeros";

const conEspacios = (texto: string) => texto.replace(/ /g, " ");

describe("lectura de números", () => {
  it.each<[string, number]>([
    ["9", 9],
    ["1,2", 1.2],
    ["1.2", 1.2],
    [" 14,50 ", 14.5],
    ["0,525", 0.525],
    [",5", 0.5],
    ["3.", 3],
    ["1.500,5", 1500.5],
    ["1,500.5", 1500.5],
    ["1.000.000", 1000000],
    ["12.345,6", 12345.6],
  ])("lee «%s» con coma o con punto", (texto, esperado) => {
    expect(leerNumero(texto)).toBe(esperado);
  });

  it.each(["", null, ".", "abc", "-3", "1..5", "1,2,3", "1,2.5", "12.34.567", "1.5000.000", "1,2,3.4.5", "1e3", "Infinity"])(
    "rechaza «%s», que no es una cantidad bien escrita",
    (texto) => {
      expect(leerNumero(texto)).toBeNull();
    },
  );

  it.each(["1000001", "1000000000000000", "99999999999999999999999999999999999", "0,00001", "0,0000000000000000000000000001"])(
    "rechaza %s, fuera de lo que se mide en el campo",
    (texto) => {
      expect(leerNumero(texto)).toBeNull();
    },
  );

  it("el cero y los bordes del rango se aceptan", () => {
    expect(leerNumero("0")).toBe(0);
    expect(leerNumero("1000000")).toBe(1000000);
    expect(leerNumero("0,0001")).toBe(0.0001);
  });

  it.each<[string, boolean]>([
    ["1.500", true],
    ["1,500", true],
    ["12.000", true],
    ["0,525", false],
    ["0.500", false],
    ["1,5", false],
    ["1.5000", false],
    ["1500", false],
    ["1.500,5", false],
    ["1.500.000", false],
  ])("avisa si «%s» podría querer decir miles: %s", (texto, esperado) => {
    expect(esAmbiguo(texto)).toBe(esperado);
  });

  it("la lectura ambigua dice cómo se tomó y cómo escribir los miles", () => {
    expect(lecturaAmbigua("1.500")).toBe("Se toma como 1,5. Para 1500, escribilo sin punto ni coma.");
    expect(lecturaAmbigua("1,5")).toBeNull();
  });
});

describe("escritura de números", () => {
  it.each<[number, UnidadDeDosis, string]>([
    [75, "L/ha", "75 L"],
    [1.25, "kg/ha", "1,25 kg"],
    [750, "cc/ha", "750 cc"],
    [1500, "cc/100 L", "1,5 L"],
    [1234.5, "cc/ha", "1,235 L"],
    [800, "g/ha", "800 g"],
    [2400, "g/100 L", "2,4 kg"],
    [0.5, "L/ha", "500 cc"],
    [0.0025, "kg/ha", "2,5 g"],
    [2.5, "g/ha", "2,5 g"],
    [12.25, "g/ha", "12,3 g"],
    [0.004, "cc/ha", "menos de 0,01 cc"],
    [0, "g/ha", "0 g"],
  ])("%s en %s se muestra como %s", (monto, unidad, esperado) => {
    expect(conEspacios(cantidad(monto, unidad))).toBe(esperado);
  });

  it("la unidad va pegada al número con un espacio que no se parte", () => {
    expect(cantidad(2000, "cc/ha")).toBe("2 L");
    expect(plata(3.8)).toBe("USD 3,80");
    expect(conUnidad(37.5, "ha")).toBe("37,5 ha");
  });

  it("la misma dosis se muestra igual en kilos que en gramos", () => {
    expect(cantidad(0.0025, "kg/ha")).toBe(cantidad(2.5, "g/ha"));
  });

  it.each<[number, number, string]>([
    [2.5, 0, "3"],
    [0.125, 2, "0,13"],
    [-2.5, 0, "-3"],
    [37.49999999999999, 1, "37,5"],
    [1250.5, 1, "1.250,5"],
  ])("redondea %s con %s decimales como %s", (valor, decimales, esperado) => {
    expect(simple(valor, decimales)).toBe(esperado);
  });

  it.each<[number, string]>([
    [3.8, "USD 3,80"],
    [-16.6, "USD -16,60"],
    [1250, "USD 1.250,00"],
    [-0.001, "USD 0,00"],
  ])("muestra %s como %s", (valor, esperado) => {
    expect(conEspacios(plata(valor))).toBe(esperado);
  });
});
