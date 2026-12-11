import { describe, expect, it } from "vitest";
import { calcularAlcance } from "./alcance";
import { configuracionInicial } from "./equipos";
import { desplazar } from "./geometria";
import { evaluarHora } from "./hora";
import type { PuntoSensible } from "./lote";
import type { HoraClima, Punto } from "./tipos";

const esquina: Punto = { lat: -33.02, lon: -60.88 };
const lote: Punto[] = [
  esquina,
  desplazar(esquina, 200, 90),
  desplazar(desplazar(esquina, 200, 90), 200, 0),
  desplazar(esquina, 200, 0),
];
const sensible = (id: string, punto: Punto): PuntoSensible => ({ id, tipo: "escuela", nombre: id, ...punto });
// 15 m al sur del lote, y lo mismo al norte.
const alSur = sensible("sur", desplazar(desplazar(esquina, 100, 90), 15, 180));
const alNorte = sensible("norte", desplazar(desplazar(esquina, 100, 90), 215, 0));
const adentro = sensible("adentro", desplazar(desplazar(esquina, 100, 90), 100, 0));

const manana: HoraClima = {
  hora: "2026-11-29T08:00",
  viento: 6,
  direccion: 0,
  rafagas: 15,
  rafagasParcial: false,
  temperatura: 24,
  humedad: 58,
  gradiente: -1.2,
  lluvia: 0,
  lluviaParcial: false,
  esDeDia: true,
};
const terrestre = configuracionInicial("autopropulsado");

describe("evaluación de una hora", () => {
  it("la deriva va para el lado contrario al que viene el viento", () => {
    expect(evaluarHora(manana, terrestre, lote, []).rumboDeriva).toBe(180);
    expect(evaluarHora({ ...manana, direccion: 225 }, terrestre, lote, []).rumboDeriva).toBe(45);
  });

  it("el alcance es el del modelo de fracción en el aire", () => {
    const h = evaluarHora(manana, terrestre, lote, []);
    expect(h.alcance?.metros).toBe(calcularAlcance("autopropulsado", "media", 0.5, 6, 24, 58).metros);
    expect(h.semiapertura).toBe(15);
  });

  it("un punto alcanzado pone la hora en rojo aunque el clima sirva", () => {
    const h = evaluarHora(manana, terrestre, lote, [alSur]);
    expect(h.semaforo.nivel).toBe("ok");
    expect(h.alcanzados.map((a) => a.punto.id)).toEqual(["sur"]);
    expect(h.alcanzados[0].distancia).toBeCloseTo(15, 0);
    expect(h.color).toBe("no");
  });

  it("el mismo punto a barlovento no cambia el nivel", () => {
    const h = evaluarHora({ ...manana, direccion: 180 }, terrestre, lote, [alSur]);
    expect(h.alcanzados).toEqual([]);
    expect(h.color).toBe("ok");
  });

  it("los alcanzados van del más cercano al más lejano", () => {
    const lejos = sensible("lejos", desplazar(desplazar(esquina, 100, 90), 5, 180));
    const h = evaluarHora(manana, terrestre, lote, [alSur, lejos]);
    expect(h.alcanzados.map((a) => a.punto.id)).toEqual(["lejos", "sur"]);
  });

  it("con calma no hay zona", () => {
    const h = evaluarHora({ ...manana, viento: 2, rafagas: 4 }, terrestre, lote, [alSur]);
    expect(h.sinZona).toBe("calma");
    expect(h.alcance).toBeNull();
    expect(h.zona).toBeNull();
    expect(h.fraccionPerdida).not.toBeNull();
    expect(h.color).toBe("no");
  });

  it("con inversión probable tampoco", () => {
    const noche = { ...manana, esDeDia: false, viento: 6, temperatura: 20, humedad: 66, gradiente: 4 };
    const h = evaluarHora(noche, terrestre, lote, []);
    expect(h.semaforo.inversion).toBe("probable");
    expect(h.sinZona).toBe("inversion");
    expect(h.alcance).toBeNull();
  });

  it("si de noche y con poco viento no se puede descartar la inversión, tampoco", () => {
    const noche = { ...manana, esDeDia: false, viento: 6, temperatura: 20, humedad: 66, gradiente: null };
    const h = evaluarHora(noche, terrestre, lote, []);
    expect(h.sinZona).toBe("inversion-sin-descartar");
    expect(h.zona).toBeNull();
    expect(h.color).toBe("no");
  });

  it("sin dirección del viento hay alcance pero no zona, y la hora nunca da verde", () => {
    const h = evaluarHora({ ...manana, direccion: null }, terrestre, lote, [alSur]);
    expect(h.sinZona).toBe("sin-direccion");
    expect(h.alcance).not.toBeNull();
    expect(h.zona).toBeNull();
    expect(h.rumboDeriva).toBeNull();
    expect(h.puntosSinRevisar).toBe(true);
    expect(h.color).toBe("precaucion");
  });

  it("sin lote hay alcance y rumbo, pero no zona dibujada", () => {
    const h = evaluarHora(manana, terrestre, [], []);
    expect(h.sinZona).toBe("sin-lote");
    expect(h.alcance).not.toBeNull();
    expect(h.rumboDeriva).toBe(180);
    expect(h.color).toBe("ok");
  });

  it("sin lote, los puntos cargados quedan sin revisar y la hora no da verde", () => {
    const h = evaluarHora(manana, terrestre, [], [alSur]);
    expect(h.alcanzados).toEqual([]);
    expect(h.puntosSinRevisar).toBe(true);
    expect(h.color).toBe("precaucion");
  });

  it("sin viento, temperatura o humedad la hora queda en gris", () => {
    for (const falta of ["viento", "temperatura", "humedad"] as const) {
      const h = evaluarHora({ ...manana, [falta]: null }, terrestre, lote, [alNorte]);
      expect(h.sinZona).toBe("sin-datos");
      expect(h.alcance).toBeNull();
      expect(h.fraccionPerdida).toBeNull();
      expect(h.color).toBe("sin-datos");
    }
  });

  it.each<[string, Partial<HoraClima>]>([
    ["calma", { viento: 2, rafagas: 4 }],
    ["inversión", { esDeDia: false, temperatura: 20, humedad: 66, gradiente: 4 }],
    ["sin dirección", { direccion: null }],
    ["sin datos", { viento: null }],
  ])("un punto dentro del lote da rojo aunque no haya zona (%s)", (_, cambios) => {
    const h = evaluarHora({ ...manana, ...cambios }, terrestre, lote, [adentro, alNorte]);
    expect(h.alcanzados.map((a) => [a.punto.id, a.distancia])).toEqual([["adentro", 0]]);
    expect(h.color).toBe("no");
  });

  it("un rojo conocido del clima gana aunque falte otro dato", () => {
    const h = evaluarHora({ ...manana, temperatura: null, rafagas: 45 }, terrestre, lote, []);
    expect(h.color).toBe("no");
  });

  it("las ráfagas o la lluvia que faltan en la hora siguiente dejan la hora al menos en amarillo", () => {
    expect(evaluarHora({ ...manana, rafagasParcial: true }, terrestre, lote, []).color).toBe("precaucion");
    expect(evaluarHora({ ...manana, lluviaParcial: true }, terrestre, lote, []).color).toBe("precaucion");
  });

  it("un alcance recortado a 2.000 m deja la hora al menos en amarillo", () => {
    const ventoso = { ...manana, viento: 30, rafagas: 30, temperatura: 36, humedad: 15 };
    const h = evaluarHora(ventoso, { equipo: "avion", altura: 3, gota: "fina" }, lote, []);
    expect(h.alcance?.recortado).toBe(true);
    expect(h.alcance?.metros).toBe(2000);
    expect(h.color).not.toBe("ok");
  });

  it("dron y avión usan los umbrales más estrictos", () => {
    const ventoso = { ...manana, viento: 14, rafagas: 14 };
    expect(evaluarHora(ventoso, terrestre, [], []).semaforo.motivos.find((m) => m.variable === "viento")?.nivel).toBe("ok");
    expect(
      evaluarHora(ventoso, configuracionInicial("dron"), [], []).semaforo.motivos.find((m) => m.variable === "viento")?.nivel,
    ).toBe("precaucion");
  });
});
