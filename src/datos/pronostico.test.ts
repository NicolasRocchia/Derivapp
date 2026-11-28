import { describe, expect, it } from "vitest";
import { claveDeLugar, convertirPronostico, horaLocal, horasVigentes } from "./pronostico";
import type { RespuestaOpenMeteo } from "./pronostico";

const respuesta: RespuestaOpenMeteo = {
  utc_offset_seconds: -10800,
  hourly: {
    time: ["2026-11-28T10:00", "2026-11-28T11:00", "2026-11-28T12:00", "2026-11-28T13:00"],
    temperature_2m: [27, 29, 30, 31],
    relative_humidity_2m: [50, 44, 40, null],
    wind_speed_10m: [9, 10, 11, 11],
    wind_direction_10m: [350, 0, 10, 20],
    wind_gusts_10m: [20, 23, null, 26],
    temperature_80m: [25, 26.1, null, 28],
    precipitation: [0, 0, 0.2, 0],
    is_day: [1, 1, 1, 0],
  },
};

// Las 14:30 UTC son las 11:30 en Zavalla.
const ahora = new Date("2026-11-28T14:30:00Z");

describe("pronóstico de Open-Meteo", () => {
  it("la hora local sale del desfase que informa la respuesta", () => {
    expect(horaLocal(ahora, -10800)).toBe("2026-11-28T11:00");
  });

  it("arranca en la hora en curso y descarta las anteriores", () => {
    const horas = convertirPronostico(respuesta, ahora);
    expect(horas[0].hora).toBe("2026-11-28T11:00");
    expect(horas[0]).toMatchObject({ viento: 10, direccion: 0, temperatura: 29, humedad: 44, temperatura80: 26.1 });
    expect(horas[0].esDeDia).toBe(true);
  });

  it("si la hora en curso no está en la respuesta, arranca desde el principio", () => {
    expect(convertirPronostico(respuesta, new Date("2027-01-01T00:00:00Z"))).toHaveLength(4);
  });
});

describe("ráfagas y precipitación: Open-Meteo las informa de la hora anterior", () => {
  it("cada hora toma lo peor entre su marca y la siguiente", () => {
    // La marca de las 11 trae lo que pasó de 10 a 11. Lo que pasa de 11 a 12 está en la de las 12.
    const tormenta: RespuestaOpenMeteo = {
      utc_offset_seconds: -10800,
      hourly: {
        ...respuesta.hourly,
        relative_humidity_2m: [50, 44, 40, 38],
        wind_gusts_10m: [8, 10, 30, 12],
        precipitation: [0, 0, 4, 0],
      },
    };
    const [once, doce, trece] = convertirPronostico(tormenta, ahora);
    expect(once.rafagas).toBe(30);
    expect(once.lluvia).toBe(4);
    expect(doce.rafagas).toBe(30);
    expect(doce.lluvia).toBe(4);
    // La última hora no tiene marca siguiente: se queda con la propia.
    expect(trece.rafagas).toBe(12);
    expect(trece.lluvia).toBe(0);
  });

  it("si falta una de las dos marcas se usa la otra, y si faltan las dos queda sin dato", () => {
    const [once, doce] = convertirPronostico(respuesta, ahora);
    expect(once.rafagas).toBe(23);
    expect(doce.rafagas).toBe(26);

    const sinRafagas: RespuestaOpenMeteo = {
      utc_offset_seconds: -10800,
      hourly: { ...respuesta.hourly, wind_gusts_10m: [null, null, null, null], precipitation: [null, null, null, null] },
    };
    const [primera] = convertirPronostico(sinRafagas, ahora);
    expect(primera.rafagas).toBeNull();
    expect(primera.lluvia).toBeNull();
  });
});

describe("datos que faltan", () => {
  it("la temperatura a 80 m que falta queda como dato faltante", () => {
    const [, doce] = convertirPronostico(respuesta, ahora);
    expect(doce.temperatura80).toBeNull();
  });

  it("una hora sin humedad, temperatura o viento conserva su lugar, marcada sin datos", () => {
    const horas = convertirPronostico(respuesta, ahora);
    expect(horas.map((h) => h.hora)).toEqual(["2026-11-28T11:00", "2026-11-28T12:00", "2026-11-28T13:00"]);
    expect(horas.map((h) => h.sinDatos === true)).toEqual([false, false, true]);
  });
});

describe("pronóstico guardado", () => {
  const horas = convertirPronostico(respuesta, new Date("2026-11-28T13:00:00Z"));

  it("de lo guardado se usan solo las horas que no pasaron", () => {
    expect(horas).toHaveLength(4);
    // A las 15:10 UTC son las 12:10 en Zavalla: quedan las horas de las 12 y de las 13.
    expect(horasVigentes(horas, -10800, new Date("2026-11-28T15:10:00Z")).map((h) => h.hora)).toEqual([
      "2026-11-28T12:00",
      "2026-11-28T13:00",
    ]);
    expect(horasVigentes(horas, -10800, new Date("2026-11-29T15:10:00Z"))).toEqual([]);
  });

  it("la clave identifica el lugar con unos 100 m de precisión", () => {
    expect(claveDeLugar({ lat: -33.01328, lon: -60.87742 })).toBe("-33.013,-60.877");
    // A unos 25 m: mismo lugar. A 700 m: otro.
    expect(claveDeLugar({ lat: -33.0131, lon: -60.8772 })).toBe("-33.013,-60.877");
    expect(claveDeLugar({ lat: -33.02, lon: -60.87742 })).not.toBe("-33.013,-60.877");
  });
});
