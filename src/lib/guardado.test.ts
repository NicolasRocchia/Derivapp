import { describe, expect, it } from "vitest";
import { esConfiguracion, esListaDePuntos, esLote, esPronosticoGuardado } from "./guardado";

// Lo guardado en el teléfono puede venir de una versión vieja o estar roto:
// se acepta solo lo que tiene la forma esperada.

describe("validación de lo guardado", () => {
  it("un lote es una lista de puntos con latitud y longitud", () => {
    expect(esLote([{ lat: -33, lon: -60.8 }])).toBe(true);
    expect(esLote([])).toBe(true);
    expect(esLote([{ lat: "-33", lon: -60.8 }])).toBe(false);
    expect(esLote([{ lat: Number.NaN, lon: -60.8 }])).toBe(false);
    expect(esLote(null)).toBe(false);
    expect(esLote({ lat: -33, lon: -60.8 })).toBe(false);
  });

  it("un punto sensible necesita id, nombre y un tipo conocido", () => {
    const punto = { id: "a", tipo: "escuela", nombre: "Escuela", lat: -33, lon: -60.8 };
    expect(esListaDePuntos([punto])).toBe(true);
    expect(esListaDePuntos([{ ...punto, tipo: "fabrica" }])).toBe(false);
    expect(esListaDePuntos([{ ...punto, nombre: 3 }])).toBe(false);
    expect(esListaDePuntos([{ id: "a", tipo: "escuela", nombre: "Escuela" }])).toBe(false);
  });

  it("una configuración necesita un equipo conocido y números positivos", () => {
    expect(esConfiguracion({ equipo: "dron", altura: 2.5, dvm: 170 })).toBe(true);
    expect(esConfiguracion({ equipo: "tractor", altura: 2.5, dvm: 170 })).toBe(false);
    expect(esConfiguracion({ equipo: "dron", altura: 0, dvm: 170 })).toBe(false);
    expect(esConfiguracion({ equipo: "dron", altura: 2.5 })).toBe(false);
    expect(esConfiguracion(null)).toBe(false);
  });

  it("no acepta valores fuera de lo que tiene sentido físico", () => {
    // Un DVM gigante daría un alcance casi nulo y una hora verde que no corresponde.
    expect(esConfiguracion({ equipo: "avion", altura: 3, dvm: 1e308 })).toBe(false);
    expect(esConfiguracion({ equipo: "avion", altura: 500, dvm: 290 })).toBe(false);
    expect(esLote([{ lat: 200, lon: -60.8 }])).toBe(false);
    expect(esLote([{ lat: -33, lon: 999 }])).toBe(false);
  });

  it("un pronóstico guardado puede traer datos faltantes y horas sin datos", () => {
    const hora = {
      hora: "2026-11-28T11:00",
      viento: 10,
      direccion: 0,
      rafagas: null,
      temperatura: 29,
      humedad: 44,
      temperatura80: null,
      lluvia: null,
      esDeDia: true,
    };
    const guardado = { clave: "-33.013,-60.877", traido: "2026-11-28T14:30:00.000Z", desfaseSegundos: -10800 };
    expect(esPronosticoGuardado({ ...guardado, horas: [hora, { ...hora, sinDatos: true }] })).toBe(true);
    expect(esPronosticoGuardado({ ...guardado, horas: [{ ...hora, viento: "fuerte" }] })).toBe(false);
    expect(esPronosticoGuardado({ ...guardado, horas: "ninguna" })).toBe(false);
    expect(esPronosticoGuardado({ horas: [hora] })).toBe(false);
  });
});
