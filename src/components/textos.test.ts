import { describe, expect, it } from "vitest";
import { causasDe, redondearMetros, textoDeConfiguracion, textoDeDistancia } from "./textos";
import { desplazar } from "@/motor/geometria";
import { evaluarHora } from "@/motor/hora";
import { evaluarHoraEnLote } from "@/motor/lote";
import type { PuntoSensible } from "@/motor/lote";
import type { HoraClima } from "@/motor/tipos";

describe("por qué una hora tiene su color", () => {
  // Un lote cuadrado de 200 m de lado y una casa 30 m al sur, del lado hacia el que va el viento norte.
  const esquina = { lat: -33, lon: -60.9 };
  const lote = [
    esquina,
    desplazar(esquina, 200, 90),
    desplazar(desplazar(esquina, 200, 90), 200, 180),
    desplazar(esquina, 200, 180),
  ];
  const casa: PuntoSensible = {
    id: "casa",
    tipo: "casas",
    nombre: "Casa",
    ...desplazar(desplazar(esquina, 100, 90), 230, 180),
  };
  const ideal: HoraClima = {
    hora: "2026-11-29T08:00",
    viento: 8,
    direccion: 0,
    rafagas: 12,
    temperatura: 22,
    humedad: 62,
    temperatura80: 21,
    lluvia: 0,
    esDeDia: true,
  };
  const evaluar = (clima: HoraClima, puntos: PuntoSensible[] = []) =>
    evaluarHoraEnLote(evaluarHora(clima, { equipo: "autopropulsado", altura: 0.5, dvm: 170 }), lote, puntos);

  it("una hora verde no tiene causas", () => {
    const hora = evaluar(ideal);
    expect(hora.color).toBe("ok");
    expect(causasDe(hora)).toBe("");
  });

  it("si el problema es el Delta T, lo nombra", () => {
    const hora = evaluar({ ...ideal, temperatura: 34, humedad: 20 });
    expect(hora.color).toBe("no");
    expect(causasDe(hora)).toBe("Delta T");
  });

  it("en una hora roja no nombra lo que apenas es amarillo", () => {
    const hora = evaluar({ ...ideal, temperatura: 34, humedad: 20, rafagas: 25 });
    expect(causasDe(hora)).toBe("Delta T");
    expect(causasDe(evaluar({ ...ideal, rafagas: 25 }))).toBe("ráfagas");
  });

  it("si el clima da pero la deriva llega a un punto, lo dice y es lo primero", () => {
    const soloElPunto = evaluar(ideal, [casa]);
    expect(soloElPunto.color).toBe("no");
    expect(causasDe(soloElPunto)).toBe("la deriva llega a un punto sensible");

    const lasDosCosas = evaluar({ ...ideal, temperatura: 34, humedad: 20 }, [casa]);
    expect(causasDe(lasDosCosas)).toBe("la deriva llega a un punto sensible · Delta T");
  });
});

describe("textos del panel", () => {
  it("los metros se redondean para no aparentar una precisión que el modelo no tiene", () => {
    expect(redondearMetros(6.4)).toBe(6);
    expect(redondearMetros(10.3)).toBe(10);
    expect(redondearMetros(67.2)).toBe(65);
    expect(redondearMetros(68)).toBe(70);
    expect(redondearMetros(152.6)).toBe(150);
    expect(redondearMetros(2640)).toBe(2600);
  });

  it("la distancia se escribe como un valor o como un rango, siempre con «unos»", () => {
    expect(textoDeDistancia({ minimo: 68, maximo: 68 })).toBe("unos 70 m");
    expect(textoDeDistancia({ minimo: 47.6, maximo: 118.3 })).toBe("entre unos 50 y 120 m");
    expect(textoDeDistancia({ minimo: 0.6, maximo: 0.6 })).toBe("menos de 1 m");
    expect(textoDeDistancia({ minimo: 0.4, maximo: 21 })).toBe("hasta unos 20 m");
    expect(textoDeDistancia({ minimo: 2640, maximo: 2640 })).toBe("unos 2.600 m");
  });

  // Entre la altura y su unidad va un espacio que no se parte, para que no queden en dos renglones.
  it("la configuración se resume en una línea", () => {
    expect(textoDeConfiguracion({ equipo: "autopropulsado", altura: 0.5, dvm: 290 })).toBe(
      "Autopropulsado · 0,5 m · gota media",
    );
    expect(textoDeConfiguracion({ equipo: "dron", altura: 2.5, dvm: 170 })).toBe("Dron · 2,5 m · gota fina");
  });

  it("avisa cuando el aplicador movió la altura o la gota", () => {
    expect(textoDeConfiguracion({ equipo: "autopropulsado", altura: 1, dvm: 170 })).toBe(
      "Autopropulsado (personalizado) · 1 m · gota fina",
    );
  });
});
