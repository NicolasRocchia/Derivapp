import { describe, expect, it } from "vitest";
import { cargasDeVuelo, planDeVuelo } from "./autonomia";
import { planDeCaldo } from "./caldo";
import { cargasDeCaldo, cargasPorVuelo, duracion, nivelDeDesvio, textoDeDesvio } from "./textos";

const conEspacios = (texto: string) => texto.replace(/ /g, " ");

describe("textos de las herramientas", () => {
  it.each<[number, number, number, string]>([
    [3000, 80, 100, "2 tanques llenos y uno de 2.000 L"],
    [40, 10, 100, "25 tanques llenos"],
    [40, 10, 4, "1 tanque lleno"],
    [40, 10, 6, "1 tanque lleno y uno de 20 L"],
    [3000, 80, 10, "Un solo tanque, con 800 L"],
  ])("las cargas de un tanque de %s L a %s L/ha en %s ha", (tanque, volumen, hectareas, esperado) => {
    expect(conEspacios(cargasDeCaldo(planDeCaldo(tanque, volumen, hectareas, [])!))).toBe(esperado);
  });

  it.each<[number, string]>([
    [50, "13 vuelos de 37,5 L y un último de 12,5 L."],
    [8, "2 vuelos de 40 L cada uno."],
    [4, "Un solo vuelo, con 40 L."],
    [1.5, "Un solo vuelo, con 15 L."],
    [6, "1 vuelo de 40 L y un último de 20 L."],
  ])("las cargas de %s ha en dron", (hectareas, esperado) => {
    const ancho = hectareas === 50 ? 9 : 6;
    const bateria = hectareas === 50 ? 10 : 60;
    const plan = planDeVuelo(40, 10, 25, ancho, bateria, hectareas)!;
    expect(conEspacios(cargasPorVuelo(cargasDeVuelo(40, 10, plan)))).toBe(esperado);
  });

  it.each<[number, string]>([
    [12.4, "12 min"],
    [59.6, "1 h 0 min"],
    [200, "3 h 20 min"],
  ])("%s minutos se escriben %s", (minutos, esperado) => {
    expect(conEspacios(duracion(minutos))).toBe(esperado);
  });

  it("el desvío dice para qué lado y cuánto", () => {
    expect(conEspacios(textoDeDesvio(5))).toBe("5 % de más.");
    expect(conEspacios(textoDeDesvio(-12.34))).toBe("12,3 % de menos.");
    expect(textoDeDesvio(1e-14)).toBe("Justo lo buscado.");
    expect(textoDeDesvio(-0.04)).toBe("Justo lo buscado.");
  });

  it("hasta 5 % está bien, hasta 10 % se tolera y más es para revisar", () => {
    expect(nivelDeDesvio(-5)).toBe("ok");
    expect(nivelDeDesvio(7)).toBe("precaucion");
    expect(nivelDeDesvio(-10)).toBe("precaucion");
    expect(nivelDeDesvio(10.1)).toBe("no");
  });
});
