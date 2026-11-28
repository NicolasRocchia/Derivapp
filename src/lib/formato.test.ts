import { describe, expect, it } from "vitest";
import { cardinal, etiquetaDeBloque, etiquetaDeHora, numero } from "./formato";

describe("formato", () => {
  it("pasa grados a punto cardinal", () => {
    expect(cardinal(0)).toBe("N");
    expect(cardinal(44)).toBe("NE");
    expect(cardinal(180)).toBe("S");
    expect(cardinal(225)).toBe("SO");
    expect(cardinal(350)).toBe("N");
    expect(cardinal(-90)).toBe("O");
  });

  it("escribe los números con coma decimal", () => {
    expect(numero(5.68, 1)).toBe("5,7");
    expect(numero(152.6)).toBe("153");
  });

  it("escribe la hora con su día", () => {
    expect(etiquetaDeHora("2026-11-29T08:00")).toBe("dom 29, 8 h");
    expect(etiquetaDeHora("2026-11-28T17:00")).toBe("sáb 28, 17 h");
  });

  it("escribe un bloque de horas, incluida su última hora", () => {
    expect(etiquetaDeBloque("2026-11-29T07:00", "2026-11-29T09:00")).toBe("dom de 7 a 10 h");
    expect(etiquetaDeBloque("2026-11-29T21:00", "2026-11-29T23:00")).toBe("dom de 21 a 24 h");
    expect(etiquetaDeBloque("2026-11-28T22:00", "2026-11-29T01:00")).toBe("sáb 22 h a dom 2 h");
  });
});
