import { describe, expect, it } from "vitest";
import { planDeCaldo } from "./caldo";

describe("caldo", () => {
  it("reparte el caldo en tanques llenos y un último tanque", () => {
    const plan = planDeCaldo(3000, 80, 100, [])!;
    expect(plan.hectareasPorTanque).toBe(37.5);
    expect(plan.litrosTotales).toBe(8000);
    expect(plan.tanquesLlenos).toBe(2);
    expect(plan.litrosUltimoTanque).toBe(2000);
  });

  it("si el caldo entra justo no queda último tanque", () => {
    const plan = planDeCaldo(40, 10, 100, [])!;
    expect(plan.tanquesLlenos).toBe(25);
    expect(plan.litrosUltimoTanque).toBe(0);
  });

  it("los restos de la coma flotante no arman un último tanque vacío", () => {
    const plan = planDeCaldo(0.3, 0.1, 9, [])!;
    expect(plan.tanquesLlenos).toBe(3);
    expect(plan.litrosUltimoTanque).toBe(0);
  });

  it("la dosis por hectárea se reparte según las hectáreas de cada tanque", () => {
    const [producto] = planDeCaldo(3000, 80, 100, [{ nombre: "Glifosato", dosis: 2, unidad: "L/ha" }])!.productos;
    expect(producto.porTanqueLleno).toBe(75);
    expect(producto.ultimoTanque).toBe(50);
    expect(producto.total).toBe(200);
  });

  it("la dosis cada 100 litros depende del volumen y no de las hectáreas", () => {
    const [producto] = planDeCaldo(3000, 80, 100, [{ nombre: "Coadyuvante", dosis: 50, unidad: "cc/100 L" }])!.productos;
    expect(producto.porTanqueLleno).toBe(1500);
    expect(producto.ultimoTanque).toBe(1000);
    expect(producto.total).toBe(4000);
  });

  it("el agua es el tanque menos los productos líquidos", () => {
    const plan = planDeCaldo(40, 10, 6, [
      { nombre: "Herbicida", dosis: 2, unidad: "L/ha" },
      { nombre: "Aceite", dosis: 500, unidad: "cc/ha" },
      { nombre: "Sulfato", dosis: 200, unidad: "g/ha" },
    ])!;
    expect(plan.tanquesLlenos).toBe(1);
    expect(plan.litrosUltimoTanque).toBe(20);
    expect(plan.aguaPorTanqueLleno).toBe(30);
    expect(plan.aguaUltimoTanque).toBe(15);
  });

  it("una mezcla que entra no se marca como excedida", () => {
    expect(planDeCaldo(40, 10, 6, [{ nombre: "Herbicida", dosis: 2, unidad: "L/ha" }])!.productosExcedenElVolumen).toBe(false);
  });

  it("si los líquidos superan el caldo el plan lo avisa", () => {
    expect(planDeCaldo(40, 10, 4, [{ nombre: "Herbicida", dosis: 12, unidad: "L/ha" }])!.productosExcedenElVolumen).toBe(true);
  });

  it("varios líquidos que juntos superan el caldo también lo avisan", () => {
    const plan = planDeCaldo(40, 10, 6, [
      { nombre: "A", dosis: 6, unidad: "L/ha" },
      { nombre: "B", dosis: 5000, unidad: "cc/ha" },
    ])!;
    expect(plan.productosExcedenElVolumen).toBe(true);
  });

  it("los sólidos no cuentan para el volumen", () => {
    expect(planDeCaldo(40, 10, 4, [{ nombre: "Sulfato", dosis: 50, unidad: "kg/ha" }])!.productosExcedenElVolumen).toBe(false);
  });

  it.each([
    [0, 10, 100],
    [40, 0, 100],
    [40, 10, 0],
    [Number.NaN, 10, 100],
  ])("sin tanque, volumen o hectáreas no hay plan (%s, %s, %s)", (tanque, volumen, hectareas) => {
    expect(planDeCaldo(tanque, volumen, hectareas, [])).toBeNull();
  });

  it("más de 10.000 tanques no es un plan", () => {
    expect(planDeCaldo(1, 1000, 100, [])).toBeNull();
  });
});
