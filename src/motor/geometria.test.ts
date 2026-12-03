import { describe, expect, it } from "vitest";
import { areaDeLote, centroDeLote, desplazar, distancia } from "./geometria";
import type { Punto } from "./tipos";

const esquina: Punto = { lat: -33.02, lon: -60.88 };
// Un lote cuadrado de 200 m de lado, con la esquina sudoeste en `esquina`.
const lote: Punto[] = [
  esquina,
  desplazar(esquina, 200, 90),
  desplazar(desplazar(esquina, 200, 90), 200, 0),
  desplazar(esquina, 200, 0),
];
const centro = desplazar(desplazar(esquina, 100, 90), 100, 0);

describe("geometría", () => {
  it("desplazar corre el punto en metros y por rumbo", () => {
    expect(desplazar(esquina, 111_320, 0).lat).toBeCloseTo(esquina.lat + 1, 6);
    expect(desplazar(esquina, 500, 180).lat).toBeLessThan(esquina.lat);
    expect(desplazar(esquina, 500, 90).lon).toBeGreaterThan(esquina.lon);
    expect(distancia(esquina, desplazar(esquina, 500, 90))).toBeCloseTo(500, 0);
    expect(distancia(esquina, desplazar(esquina, 500, 225))).toBeCloseTo(500, 0);
  });

  it("el centro del lote es el promedio de sus vértices", () => {
    const c = centroDeLote(lote);
    expect(distancia(c, centro)).toBeLessThan(0.5);
  });

  it("el área de un lote sale en metros cuadrados, y da cero si no es un polígono", () => {
    expect(areaDeLote(lote) / 40_000).toBeCloseTo(1, 2);
    expect(areaDeLote([esquina, esquina, esquina])).toBe(0);
    expect(areaDeLote([esquina, desplazar(esquina, 100, 90), desplazar(esquina, 200, 90)])).toBeLessThan(1);
    expect(areaDeLote(lote.slice(0, 2))).toBe(0);
  });
});
