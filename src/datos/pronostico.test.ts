import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ServicioSaturado,
  claveDeLugar,
  convertirPronostico,
  frescura,
  horaLocal,
  horasVigentes,
  tieneLoMinimo,
  traerPronostico,
} from "./pronostico";
import type { PerfilOpenMeteo, RespuestaOpenMeteo } from "./pronostico";

const respuesta: RespuestaOpenMeteo = {
  utc_offset_seconds: -10800,
  hourly: {
    time: ["2026-11-28T10:00", "2026-11-28T11:00", "2026-11-28T12:00", "2026-11-28T13:00"],
    temperature_2m: [27, 29, 30, 31],
    relative_humidity_2m: [50, 44, 40, null],
    wind_speed_10m: [9, 10, 11, 11],
    wind_direction_10m: [350, 0, 10, 20],
    wind_gusts_10m: [20, 23, null, 26],
    precipitation: [0, 0, 0.2, 0],
    is_day: [1, 1, 1, 0],
  },
};

const perfil: PerfilOpenMeteo = {
  hourly: {
    time: ["2026-11-28T11:00", "2026-11-28T12:00", "2026-11-28T13:00"],
    temperature_2m: [27.5, 28, null],
    temperature_80m: [26, null, 28],
  },
};

// Las 14:30 UTC son las 11:30 en Zavalla.
const ahora = new Date("2026-11-28T14:30:00Z");

describe("pronóstico de Open-Meteo", () => {
  it("la hora local sale del desfase que informa la respuesta", () => {
    expect(horaLocal(ahora, -10800)).toBe("2026-11-28T11:00");
  });

  it("arranca en la hora en curso y descarta las anteriores", () => {
    const horas = convertirPronostico(respuesta, perfil, ahora);
    expect(horas[0].hora).toBe("2026-11-28T11:00");
    expect(horas[0]).toMatchObject({ viento: 10, direccion: 0, temperatura: 29, humedad: 44, gradiente: -1.5 });
    expect(horas[0].esDeDia).toBe(true);
  });

  it("si la hora en curso no está en la respuesta, arranca desde el principio", () => {
    expect(convertirPronostico(respuesta, perfil, new Date("2027-01-01T00:00:00Z"))).toHaveLength(4);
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
    const [once, doce, trece] = convertirPronostico(tormenta, perfil, ahora);
    expect(once.rafagas).toBe(30);
    expect(once.lluvia).toBe(4);
    expect(doce.rafagas).toBe(30);
    expect(doce.lluvia).toBe(4);
    // La última hora no tiene marca siguiente: se queda con la propia.
    expect(trece.rafagas).toBe(12);
    expect(trece.lluvia).toBe(0);
  });

  it("si falta una de las dos marcas se usa la otra, y si faltan las dos queda sin dato", () => {
    const [once, doce] = convertirPronostico(respuesta, perfil, ahora);
    expect(once.rafagas).toBe(23);
    expect(doce.rafagas).toBe(26);

    const sinRafagas: RespuestaOpenMeteo = {
      utc_offset_seconds: -10800,
      hourly: { ...respuesta.hourly, wind_gusts_10m: [null, null, null, null], precipitation: [null, null, null, null] },
    };
    const [primera] = convertirPronostico(sinRafagas, perfil, ahora);
    expect(primera.rafagas).toBeNull();
    expect(primera.lluvia).toBeNull();
  });
});

describe("datos que faltan", () => {
  it("una hora sin el par de temperaturas del perfil queda sin gradiente", () => {
    expect(convertirPronostico(respuesta, perfil, ahora).map((h) => h.gradiente)).toEqual([-1.5, null, null]);
    expect(convertirPronostico(respuesta, null, ahora).map((h) => h.gradiente)).toEqual([null, null, null]);
  });

  it("una hora sin humedad, temperatura o viento conserva su lugar, con el dato en null", () => {
    const horas = convertirPronostico(respuesta, perfil, ahora);
    expect(horas.map((h) => h.hora)).toEqual(["2026-11-28T11:00", "2026-11-28T12:00", "2026-11-28T13:00"]);
    expect(horas.map(tieneLoMinimo)).toEqual([true, true, false]);
    expect(horas[2].humedad).toBeNull();
  });

  it("si falta la marca siguiente de las ráfagas o la lluvia, el dato queda parcial", () => {
    const parcial: RespuestaOpenMeteo = {
      utc_offset_seconds: -10800,
      hourly: { ...respuesta.hourly, wind_gusts_10m: [20, 23, 25, null], precipitation: [0, 0, 0.2, null] },
    };
    const [once, doce, trece] = convertirPronostico(parcial, perfil, ahora);
    expect([once.rafagasParcial, doce.rafagasParcial, trece.rafagasParcial]).toEqual([false, true, false]);
    expect([once.lluviaParcial, doce.lluviaParcial]).toEqual([false, true]);
    expect(doce.rafagas).toBe(25);
  });

  it("la dirección que falta queda en null, sin inventar un rumbo", () => {
    const sinDireccion: RespuestaOpenMeteo = {
      utc_offset_seconds: -10800,
      hourly: { ...respuesta.hourly, wind_direction_10m: [350, null, 10, 20] },
    };
    expect(convertirPronostico(sinDireccion, perfil, ahora)[0].direccion).toBeNull();
  });
});

describe("pronóstico guardado", () => {
  const horas = convertirPronostico(respuesta, perfil, new Date("2026-11-28T13:00:00Z"));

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

  it("un pronóstico es fresco hasta las 3 horas, viejo hasta las 12 y después vence", () => {
    const traido = "2026-11-28T12:00:00.000Z";
    expect(frescura(traido, new Date("2026-11-28T12:05:00Z"))).toBe("fresco");
    expect(frescura(traido, new Date("2026-11-28T15:00:00Z"))).toBe("fresco");
    expect(frescura(traido, new Date("2026-11-28T15:01:00Z"))).toBe("viejo");
    expect(frescura(traido, new Date("2026-11-29T00:00:00Z"))).toBe("viejo");
    expect(frescura(traido, new Date("2026-11-29T00:01:00Z"))).toBe("vencido");
  });

  it("una fecha que no se puede leer cuenta como vencida", () => {
    expect(frescura("cualquier cosa", new Date("2026-11-28T12:05:00Z"))).toBe("vencido");
  });
});

describe("pedido a Open-Meteo", () => {
  const lugar = { lat: -33.01328, lon: -60.87742 };
  const responder = (estado: number, cuerpo: unknown) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(cuerpo), { status: estado })),
    );

  afterEach(() => vi.unstubAllGlobals());

  it("pide el lugar con dos decimales, para no revelar dónde está el lote", async () => {
    responder(200, respuesta);
    const pronostico = await traerPronostico(lugar, ahora);
    expect(pronostico.horas[0].hora).toBe("2026-11-28T11:00");
    expect(pronostico.traido).toBe(ahora.toISOString());

    const pedido = new URL(String(vi.mocked(fetch).mock.calls[0][0]));
    expect(pedido.searchParams.get("latitude")).toBe("-33.01");
    expect(pedido.searchParams.get("longitude")).toBe("-60.88");
  });

  const esDelPerfil = (pedido: unknown) => new URL(String(pedido)).searchParams.get("models") === "icon_global";

  it("pide las dos temperaturas de la inversión al mismo modelo, y el gradiente sale solo de ahí", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (pedido: unknown) => new Response(JSON.stringify(esDelPerfil(pedido) ? perfil : respuesta))),
    );
    const { horas } = await traerPronostico(lugar, ahora);
    expect(horas[0]).toMatchObject({ temperatura: 29, gradiente: -1.5 });

    const pedidos = vi.mocked(fetch).mock.calls.map(([pedido]) => new URL(String(pedido)).searchParams);
    expect(pedidos).toHaveLength(2);
    const delPerfil = pedidos.find((p) => p.has("models"));
    expect(delPerfil?.get("hourly")).toBe("temperature_2m,temperature_80m");
    expect(delPerfil?.get("latitude")).toBe("-33.01");
    expect(pedidos.find((p) => !p.has("models"))?.get("hourly")).not.toContain("temperature_80m");
  });

  it.each<[string, () => Promise<Response>]>([
    ["lo rechazan", async () => new Response("{}", { status: 429 })],
    ["no hay conexión", async () => Promise.reject(new TypeError("Failed to fetch"))],
    ["no es JSON", async () => new Response("<html>")],
    ["viene vacío", async () => new Response("{}")],
  ])("si falla solo el pedido de la inversión, el pronóstico llega igual (%s)", async (_, fallar) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (pedido: unknown) => (esDelPerfil(pedido) ? fallar() : new Response(JSON.stringify(respuesta)))),
    );
    const { horas } = await traerPronostico(lugar, ahora);
    expect(horas[0]).toMatchObject({ viento: 10, gradiente: null });
  });

  it("un rechazo por exceso de consultas se distingue de las demás fallas", async () => {
    responder(429, { error: true, reason: "Hourly API request limit exceeded." });
    await expect(traerPronostico(lugar, ahora)).rejects.toBeInstanceOf(ServicioSaturado);

    responder(500, {});
    const falla: unknown = await traerPronostico(lugar, ahora).catch((error: unknown) => error);
    expect(falla).toBeInstanceOf(Error);
    expect(falla).not.toBeInstanceOf(ServicioSaturado);
  });

  it("una respuesta sin ningún dato es una falla, no un pronóstico vacío", async () => {
    const vacia = [null, null, null, null];
    responder(200, {
      ...respuesta,
      hourly: {
        ...respuesta.hourly,
        wind_speed_10m: vacia,
        wind_gusts_10m: vacia,
        temperature_2m: vacia,
        relative_humidity_2m: vacia,
        precipitation: vacia,
      },
    });
    await expect(traerPronostico(lugar, ahora)).rejects.toThrow("sin datos");
  });

  it("una respuesta sin humedad igual se acepta: las ráfagas que trae pueden ser rojo", async () => {
    responder(200, { ...respuesta, hourly: { ...respuesta.hourly, relative_humidity_2m: [null, null, null, null] } });
    const pronostico = await traerPronostico(lugar, ahora);
    expect(pronostico.horas.some(tieneLoMinimo)).toBe(false);
    expect(pronostico.horas[0].rafagas).not.toBeNull();
  });
});
