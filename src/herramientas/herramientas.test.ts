import { describe, expect, it } from "vitest";
import { cargasDeVuelo, planDeVuelo } from "./autonomia";
import { caudalPorMinuto, desvioPorcentual, volumenAplicado } from "./calibracion";
import { costoPorHectarea, gananciaPorHectarea, hectareasDeEquilibrio } from "./costos";
import { cada100Litros, porHectarea, porcentajeDelCaldo } from "./dosis";

describe("calibración", () => {
  it("el caudal por pico sale del volumen, la velocidad y la distancia entre picos", () => {
    expect(caudalPorMinuto(80, 20, 0.525)).toBeCloseTo(1.4, 10);
  });

  it("el caudal de un dron sale del ancho de labor", () => {
    expect(caudalPorMinuto(10, 25, 6)).toBeCloseTo(2.5, 10);
  });

  it("el volumen aplicado es la inversa del caudal", () => {
    expect(volumenAplicado(caudalPorMinuto(80, 20, 0.525), 20, 0.525)).toBeCloseTo(80, 10);
  });

  it.each([
    [80, 84, 5],
    [80, 72, -10],
  ])("el desvío es un porcentaje del volumen buscado (%s → %s)", (buscado, real, esperado) => {
    expect(desvioPorcentual(buscado, real)).toBeCloseTo(esperado, 10);
  });
});

describe("conversor de dosis", () => {
  it("la concentración y la dosis por hectárea son inversas", () => {
    expect(porHectarea(200, 80)).toBe(160);
    expect(cada100Litros(160, 80)).toBe(200);
  });

  it("mil cc cada 100 litros es el uno por ciento", () => {
    expect(porcentajeDelCaldo(1000)).toBe(1);
    expect(porcentajeDelCaldo(200)).toBe(0.2);
  });
});

describe("autonomía del dron", () => {
  it("si la batería se agota antes que el tanque, el vuelo lo limita la batería", () => {
    const plan = planDeVuelo(40, 10, 25, 6, 10, 50)!;
    expect(plan.hectareasPorHora).toBe(15);
    expect(plan.hectareasPorTanque).toBe(4);
    expect(plan.hectareasPorBateria).toBe(2.5);
    expect(plan.limita).toBe("bateria");
    expect(plan.vuelos).toBe(20);
    expect(plan.minutosDeVuelo).toBe(200);
    expect(plan.litrosTotales).toBe(500);
  });

  it("con batería de sobra, el vuelo lo limita el tanque", () => {
    const plan = planDeVuelo(40, 20, 25, 6, 12, 10)!;
    expect(plan.hectareasPorVuelo).toBe(2);
    expect(plan.limita).toBe("tanque");
    expect(plan.vuelos).toBe(5);
  });

  it("los vuelos se redondean para arriba", () => {
    expect(planDeVuelo(40, 10, 25, 6, 60, 9)!.vuelos).toBe(3);
  });

  it("sin algún dato no hay plan de vuelo", () => {
    expect(planDeVuelo(40, 10, 0, 6, 10, 50)).toBeNull();
  });

  it("el último vuelo lleva solo lo que falta y la suma es el caldo total", () => {
    const plan = planDeVuelo(40, 10, 25, 9, 10, 50)!;
    const cargas = cargasDeVuelo(40, 10, plan);
    expect(cargas.vuelosCompletos).toBe(13);
    expect(cargas.litrosPorVueloCompleto).toBeCloseTo(37.5, 10);
    expect(cargas.litrosUltimoVuelo).toBeCloseTo(12.5, 10);
    expect(cargas.vuelosCompletos + 1).toBe(plan.vuelos);
    expect(cargas.vuelosCompletos * cargas.litrosPorVueloCompleto + cargas.litrosUltimoVuelo).toBeCloseTo(plan.litrosTotales, 10);
  });

  it("si el trabajo entra justo no hay vuelo parcial", () => {
    const plan = planDeVuelo(40, 10, 25, 6, 60, 8)!;
    expect(cargasDeVuelo(40, 10, plan)).toEqual({ vuelosCompletos: 2, litrosPorVueloCompleto: 40, litrosUltimoVuelo: 0 });
  });

  it("un trabajo más chico que un vuelo carga solo lo suyo", () => {
    const plan = planDeVuelo(40, 10, 25, 6, 60, 1.5)!;
    expect(cargasDeVuelo(40, 10, plan)).toEqual({ vuelosCompletos: 0, litrosPorVueloCompleto: 40, litrosUltimoVuelo: 15 });
  });
});

describe("costos y rentabilidad", () => {
  it.each([
    [10, 10, 10.0],
    [20, 10, 9.5],
    [10, 180, 27.0],
    [180, 10, 9.06],
    [60, 130, 11.17],
  ])("el costo por hectárea reproduce la planilla (%s ha, %s km)", (hectareas, km, esperado) => {
    expect(costoPorHectarea(9, 1, km, hectareas)).toBeCloseTo(esperado, 2);
  });

  it.each([
    [10, 10, 3.8],
    [10, 50, -1.0],
    [10, 180, -16.6],
    [180, 10, 4.93],
    [70, 110, 3.11],
  ])("la ganancia por hectárea reproduce la planilla (%s ha, %s km)", (hectareas, km, esperado) => {
    expect(gananciaPorHectarea(14, 9, 1.2, km, hectareas)).toBeCloseTo(esperado, 2);
  });

  it("en las hectáreas de equilibrio la ganancia es cero", () => {
    const hectareas = hectareasDeEquilibrio(14, 9, 1.2, 50)!;
    expect(hectareas).toBeCloseTo(12, 10);
    expect(gananciaPorHectarea(14, 9, 1.2, 50, hectareas)).toBeCloseTo(0, 10);
  });

  it("si el cobro no cubre el costo del dron no hay equilibrio", () => {
    expect(hectareasDeEquilibrio(9, 9, 1.2, 50)).toBeNull();
  });
});
