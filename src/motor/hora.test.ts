import { describe, expect, it } from "vitest";
import { configuracionInicial } from "./equipos";
import { aperturaDeZona, evaluarHora } from "./hora";
import type { HoraClima } from "./tipos";

const manana: HoraClima = {
  hora: "2026-11-29T08:00",
  viento: 6,
  direccion: 0,
  rafagas: 15,
  temperatura: 24,
  humedad: 58,
  temperatura80: 22.8,
  lluvia: 0,
  esDeDia: true,
};

describe("evaluación de una hora", () => {
  it("la deriva va para el lado contrario al que viene el viento", () => {
    expect(evaluarHora(manana, configuracionInicial("autopropulsado")).rumboDeriva).toBe(180);
    expect(evaluarHora({ ...manana, direccion: 225 }, configuracionInicial("autopropulsado")).rumboDeriva).toBe(45);
  });

  it("la zona se abre más con poco viento", () => {
    expect(aperturaDeZona(10)).toBe(15);
    expect(aperturaDeZona(9.9)).toBe(25);
    expect(aperturaDeZona(5)).toBe(25);
    expect(aperturaDeZona(4.9)).toBe(40);
  });

  it("el Delta T entra al motor sin redondear", () => {
    // Con 5,683 °C en lugar de 5,7 el alcance es 10,2 m y no 10,3.
    const e = evaluarHora(manana, configuracionInicial("autopropulsado"));
    expect(e.semaforo.nivel).toBe("ok");
    expect(e.alcance?.minimo.toFixed(1)).toBe("10.2");
    expect(e.diametroCritico.toFixed(0)).toBe("74");
    expect((e.fraccionEnAire * 100).toFixed(1)).toBe("1.4");
  });

  it("con calma no hay zona", () => {
    const e = evaluarHora({ ...manana, viento: 2, rafagas: 4 }, configuracionInicial("autopropulsado"));
    expect(e.alcance).toBeNull();
    expect(e.semaforo.nivel).toBe("no");
  });

  it("con inversión probable tampoco", () => {
    const noche = { ...manana, esDeDia: false, viento: 6, temperatura: 20, humedad: 66, temperatura80: 24 };
    const e = evaluarHora(noche, configuracionInicial("autopropulsado"));
    expect(e.semaforo.inversion).toBe("probable");
    expect(e.alcance).toBeNull();
  });

  it("una hora roja por el clima igual dibuja su zona", () => {
    const tarde = { ...manana, viento: 13, direccion: 45, rafagas: 29, temperatura: 32, humedad: 26 };
    const e = evaluarHora(tarde, configuracionInicial("autopropulsado"));
    expect(e.semaforo.nivel).toBe("no");
    expect(e.rumboDeriva).toBe(225);
    expect(e.apertura).toBe(15);
    expect(e.alcance).not.toBeNull();
  });

  it("dron y avión usan los umbrales más estrictos", () => {
    const ventoso = { ...manana, viento: 14, rafagas: 14 };
    expect(evaluarHora(ventoso, configuracionInicial("autopropulsado")).semaforo.motivos[0].nivel).toBe("ok");
    expect(evaluarHora(ventoso, configuracionInicial("dron")).semaforo.motivos[0].nivel).toBe("precaucion");
  });
});
