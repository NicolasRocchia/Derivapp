import { describe, expect, it } from "vitest";
import {
  areaDeLote,
  centroDeLote,
  desplazar,
  distancia,
  distanciaASotavento,
  envolventeConvexa,
  puntoEnPoligono,
  zonaDeDeriva,
} from "./geometria";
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

  it("la envolvente descarta los puntos interiores", () => {
    expect(envolventeConvexa([...lote, centro])).toHaveLength(4);
  });

  it("la zona se extiende hacia donde va la deriva", () => {
    // Viento del norte: la deriva va al sur.
    const zona = zonaDeDeriva(lote, 100, 180, 15);
    const alSur = (metros: number) => desplazar(desplazar(esquina, 100, 90), metros, 180);
    const alNorte = desplazar(centro, 150, 0);

    expect(puntoEnPoligono(alSur(50), zona)).toBe(true);
    expect(puntoEnPoligono(alSur(95), zona)).toBe(true);
    expect(puntoEnPoligono(alSur(150), zona)).toBe(false);
    expect(puntoEnPoligono(alNorte, zona)).toBe(false);
    expect(puntoEnPoligono(centro, zona)).toBe(true);
  });

  it("la apertura ensancha la zona hacia los costados", () => {
    // 80 m al sur del borde y 15 m al este del lote: adentro solo si la zona se abre.
    const alCostado = desplazar(desplazar(desplazar(esquina, 200, 90), 15, 90), 80, 180);
    expect(puntoEnPoligono(alCostado, zonaDeDeriva(lote, 100, 180, 0))).toBe(false);
    expect(puntoEnPoligono(alCostado, zonaDeDeriva(lote, 100, 180, 25))).toBe(true);
  });

  it("la zona sigue el arco completo de la apertura, no una cuerda entre sus extremos", () => {
    // A 99 m de la esquina sudeste, a mitad de camino entre el eje y el borde de la apertura.
    // Con solo tres rumbos la zona llegaba ahí a 97,6 m y este punto quedaba afuera.
    const sudeste = desplazar(esquina, 200, 90);
    const enElArco = desplazar(sudeste, 99, 167.5);
    expect(puntoEnPoligono(enElArco, zonaDeDeriva(lote, 100, 180, 25))).toBe(true);
    expect(puntoEnPoligono(desplazar(sudeste, 101, 167.5), zonaDeDeriva(lote, 100, 180, 25))).toBe(false);
  });

  it("el área de un lote sale en metros cuadrados, y da cero si no es un polígono", () => {
    expect(areaDeLote(lote) / 40_000).toBeCloseTo(1, 2);
    expect(areaDeLote([esquina, esquina, esquina])).toBe(0);
    expect(areaDeLote([esquina, desplazar(esquina, 100, 90), desplazar(esquina, 200, 90)])).toBeLessThan(1);
    expect(areaDeLote(lote.slice(0, 2))).toBe(0);
  });

  it("la distancia a sotavento es el menor alcance que toca al punto", () => {
    const alSur = desplazar(desplazar(esquina, 100, 90), 60, 180);
    expect(distanciaASotavento(alSur, lote, 180, 15)).toBeCloseTo(60, 0);
    // Con la deriva yendo al norte, ese punto queda a barlovento.
    expect(distanciaASotavento(alSur, lote, 0, 15)).toBeNull();
    expect(distanciaASotavento(centro, lote, 180, 15)).toBe(0);
  });

  it("sin alcance o sin lote no hay zona", () => {
    expect(zonaDeDeriva(lote, 0, 180, 15)).toEqual([]);
    expect(zonaDeDeriva(lote.slice(0, 2), 100, 180, 15)).toEqual([]);
  });
});
