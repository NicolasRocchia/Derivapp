import { describe, expect, it } from "vitest";
import { bulboHumedo, deltaT } from "./deltaT";

describe("Delta T", () => {
  // Valores de control de la hoja del motor.
  it.each([
    [20, 50, "13.70", "6.30"],
    [24, 58, "18.32", "5.68"],
    [19, 68, "15.10", "3.90"],
    [32, 26, "18.90", "13.10"],
    [30, 35, "19.45", "10.55"],
  ])("con %d °C y %d %% de humedad", (temperatura, humedad, bulbo, delta) => {
    expect(bulboHumedo(temperatura, humedad).toFixed(2)).toBe(bulbo);
    expect(deltaT(temperatura, humedad).toFixed(2)).toBe(delta);
  });

  it("con humedad del 100 % se toma como cero y no da negativo", () => {
    expect(bulboHumedo(30, 100)).toBeGreaterThan(30);
    expect(deltaT(30, 100)).toBe(0);
  });
});
