import { describe, expect, it } from "vitest";
import { convertirConfiguracionV1, esConfiguracion, esListaDePuntos, esLote, esPronosticoGuardado } from "./guardado";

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

  it("una configuración necesita un equipo y una gota conocidos, y una altura dentro del rango", () => {
    expect(esConfiguracion({ equipo: "dron", altura: 3, gota: "fina" })).toBe(true);
    expect(esConfiguracion({ equipo: "mochila", altura: 0.3, gota: "gruesa" })).toBe(true);
    expect(esConfiguracion({ equipo: "tractor", altura: 3, gota: "fina" })).toBe(false);
    expect(esConfiguracion({ equipo: "dron", altura: 3, gota: "muy-fina" })).toBe(false);
    expect(esConfiguracion({ equipo: "dron", altura: 0.5, gota: "fina" })).toBe(false);
    expect(esConfiguracion({ equipo: "autopropulsado", altura: 500, gota: "media" })).toBe(false);
    expect(esConfiguracion({ equipo: "dron", altura: 3, dvm: 170 })).toBe(false);
    expect(esConfiguracion(null)).toBe(false);
  });

  it("no acepta coordenadas fuera del mapa", () => {
    expect(esLote([{ lat: 200, lon: -60.8 }])).toBe(false);
    expect(esLote([{ lat: -33, lon: 999 }])).toBe(false);
  });

  it("un pronóstico guardado puede traer datos faltantes y horas sin datos", () => {
    const hora = {
      hora: "2026-11-28T11:00",
      viento: 10,
      direccion: 0,
      rafagas: null,
      rafagasParcial: false,
      temperatura: 29,
      humedad: 44,
      gradiente: null,
      lluvia: null,
      lluviaParcial: false,
      esDeDia: true,
    };
    const guardado = { clave: "-33.013,-60.877", traido: "2026-11-28T14:30:00.000Z", desfaseSegundos: -10800 };
    expect(esPronosticoGuardado({ ...guardado, horas: [hora, { ...hora, viento: null, humedad: null }] })).toBe(true);
    // El formato anterior traía la temperatura a 80 m de otro modelo que la de 2 m: se descarta.
    expect(esPronosticoGuardado({ ...guardado, horas: [{ ...hora, gradiente: undefined, temperatura80: 30 }] })).toBe(false);
    // El formato anterior no decía qué dato era parcial: se descarta.
    expect(esPronosticoGuardado({ ...guardado, horas: [{ ...hora, rafagasParcial: undefined }] })).toBe(false);
    expect(esPronosticoGuardado({ ...guardado, horas: [{ ...hora, viento: "fuerte" }] })).toBe(false);
    expect(esPronosticoGuardado({ ...guardado, horas: "ninguna" })).toBe(false);
    expect(esPronosticoGuardado({ horas: [hora] })).toBe(false);
  });
});

describe("configuración del formato anterior", () => {
  it("la gota pasa a la clase de DVM más cercano y, a igual distancia, a la más fina", () => {
    expect(convertirConfiguracionV1({ equipo: "autopropulsado", altura: 0.5, dvm: 290 })).toEqual({
      config: { equipo: "autopropulsado", altura: 0.5, gota: "media" },
      cambios: [],
    });
    expect(convertirConfiguracionV1({ equipo: "dron", altura: 2.5, dvm: 230 })?.config.gota).toBe("fina");
    expect(convertirConfiguracionV1({ equipo: "dron", altura: 2.5, dvm: 231 })?.config.gota).toBe("media");
  });

  it("la gota muy fina pasa a fina y lo dice", () => {
    const conversion = convertirConfiguracionV1({ equipo: "avion", altura: 3, dvm: 85 });
    expect(conversion?.config).toEqual({ equipo: "avion", altura: 3, gota: "fina" });
    expect(conversion?.cambios).toEqual(["la gota muy fina pasó a fina, que es la más fina del modelo nuevo"]);
  });

  it("una altura fuera del rango nuevo se lleva al borde y lo dice", () => {
    const conversion = convertirConfiguracionV1({ equipo: "dron", altura: 0.5, dvm: 170 });
    expect(conversion?.config.altura).toBe(1);
    expect(conversion?.cambios).toEqual(["la altura pasó de 0,5 a 1 m"]);
  });

  it("convertir dos veces da lo mismo, y lo que no es una v1 válida no se convierte", () => {
    const v1 = { equipo: "dron", altura: 2.5, dvm: 170 };
    expect(convertirConfiguracionV1(v1)).toEqual(convertirConfiguracionV1(v1));
    expect(convertirConfiguracionV1({ equipo: "mochila", altura: 0.3, dvm: 370 })).toBeNull();
    expect(convertirConfiguracionV1({ equipo: "dron", altura: 2.5, dvm: 1e308 })).toBeNull();
    expect(convertirConfiguracionV1({ equipo: "dron", altura: 3, gota: "fina" })).toBeNull();
    expect(convertirConfiguracionV1(null)).toBeNull();
  });
});
