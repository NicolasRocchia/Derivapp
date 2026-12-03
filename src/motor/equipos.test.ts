import { describe, expect, it } from "vitest";
import { EQUIPOS, configuracionInicial, gotaMasGruesa } from "./equipos";

describe("equipos", () => {
  it("cada equipo arranca con la altura y la gota de su perfil en AgroConnect", () => {
    expect(configuracionInicial("autopropulsado")).toEqual({ equipo: "autopropulsado", altura: 0.5, gota: "media" });
    expect(configuracionInicial("dron")).toEqual({ equipo: "dron", altura: 3, gota: "fina" });
    expect(configuracionInicial("avion")).toEqual({ equipo: "avion", altura: 3, gota: "fina" });
    expect(configuracionInicial("mochila")).toEqual({ equipo: "mochila", altura: 0.3, gota: "gruesa" });
  });

  it("el control de altura usa el rango del modelo; el avión, uno solo para el dibujo", () => {
    expect([EQUIPOS.autopropulsado.alturaMinima, EQUIPOS.autopropulsado.alturaMaxima]).toEqual([0.3, 3]);
    expect([EQUIPOS.dron.alturaMinima, EQUIPOS.dron.alturaMaxima]).toEqual([1, 6]);
    expect([EQUIPOS.mochila.alturaMinima, EQUIPOS.mochila.alturaMaxima]).toEqual([0.2, 1.5]);
    expect([EQUIPOS.avion.alturaMinima, EQUIPOS.avion.alturaMaxima]).toEqual([2, 6]);
  });

  it("la altura inicial de cada equipo está dentro de su rango", () => {
    for (const perfil of Object.values(EQUIPOS)) {
      expect(perfil.alturaInicial).toBeGreaterThanOrEqual(perfil.alturaMinima);
      expect(perfil.alturaInicial).toBeLessThanOrEqual(perfil.alturaMaxima);
    }
  });

  it("dron y avión son aéreos: usan los umbrales más estrictos", () => {
    expect(Object.values(EQUIPOS).filter((p) => p.aereo).map((p) => p.id)).toEqual(["dron", "avion"]);
  });

  it("la gota más gruesa que la extra gruesa no existe", () => {
    expect(gotaMasGruesa("fina")).toBe("media");
    expect(gotaMasGruesa("muy-gruesa")).toBe("extra-gruesa");
    expect(gotaMasGruesa("extra-gruesa")).toBeNull();
  });
});
