import { describe, expect, it } from "vitest";
import { convertirPronostico, horaLocal } from "./pronostico";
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
    expect(horas[0]).toEqual({
      hora: "2026-11-28T11:00",
      viento: 10,
      direccion: 0,
      rafagas: 23,
      temperatura: 29,
      humedad: 44,
      temperatura80: 26.1,
      lluvia: 0,
      esDeDia: true,
    });
  });

  it("completa lo que falta: ráfagas con el viento y los 80 m sin dato", () => {
    const [, mediodia] = convertirPronostico(respuesta, ahora);
    expect(mediodia.rafagas).toBe(11);
    expect(mediodia.temperatura80).toBeNull();
    expect(mediodia.lluvia).toBe(0.2);
  });

  it("descarta las horas sin humedad, temperatura o viento", () => {
    expect(convertirPronostico(respuesta, ahora).map((h) => h.hora)).toEqual([
      "2026-11-28T11:00",
      "2026-11-28T12:00",
    ]);
  });

  it("si la hora en curso no está en la respuesta, arranca desde el principio", () => {
    expect(convertirPronostico(respuesta, new Date("2027-01-01T00:00:00Z"))).toHaveLength(3);
  });
});
