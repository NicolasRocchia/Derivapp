import { describe, expect, it } from "vitest";
import {
  RECORTE,
  TITULO,
  causasDe,
  filasDe,
  litros,
  metrosDelLote,
  redondearMetros,
  textoDeAlcance,
  textoDeConfiguracion,
  textoDeDistancia,
  textoDeVentana,
  titularDe,
} from "./textos";
import { desplazar } from "@/motor/geometria";
import { evaluarHora } from "@/motor/hora";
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
    rafagasParcial: false,
    temperatura: 22,
    humedad: 62,
    gradiente: -1,
    lluvia: 0,
    lluviaParcial: false,
    esDeDia: true,
  };
  const evaluar = (clima: HoraClima, puntos: PuntoSensible[] = []) =>
    evaluarHora(clima, { equipo: "autopropulsado", altura: 0.5, gota: "fina" }, lote, puntos);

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

  it("sin dirección del viento lo nombra, sin sumar los puntos que no se revisaron", () => {
    expect(causasDe(evaluar({ ...ideal, direccion: null }, [casa]))).toBe("sin dirección del viento");
  });

  it("una hora sin datos lo dice", () => {
    const hora = evaluar({ ...ideal, viento: null });
    expect(hora.color).toBe("sin-datos");
    expect(causasDe(hora)).toBe("sin datos del pronóstico");
    expect(titularDe(hora, false)).toBe("El pronóstico no trae datos para esta hora.");
  });

  it("el titular nombra el punto alcanzado más cercano y a cuántos metros del lote", () => {
    const hora = evaluar(ideal, [casa]);
    expect(titularDe(hora, true)).toMatch(/^La deriva estimada alcanza Casa, a (29|30).m del lote\.$/);
    expect(filasDe(hora)[0]).toMatchObject({ nivel: "no" });
    expect(titularDe(evaluar(ideal), true)).toBe(
      "El clima acompaña y la deriva estimada no alcanza ningún punto cargado.",
    );
    expect(titularDe(evaluar(ideal), false)).toBe("El clima acompaña.");
  });

  it("un punto dentro del lote se nombra como tal", () => {
    const adentro: PuntoSensible = { ...casa, id: "galpon", nombre: "Galpón", ...desplazar(desplazar(esquina, 100, 90), 100, 180) };
    const hora = evaluar({ ...ideal, viento: 2, rafagas: 4 }, [adentro]);
    expect(titularDe(hora, true)).toBe("Galpón está dentro del lote.");
    expect(filasDe(hora)[0].texto).toBe("Galpón está dentro del lote: la aplicación lo alcanza con cualquier viento.");
  });

  it("un alcance recortado se avisa en la lista", () => {
    const tormenta = { ...ideal, viento: 30, rafagas: 30, temperatura: 36, humedad: 15 };
    const hora = evaluarHora(tormenta, { equipo: "avion", altura: 3, gota: "fina" }, lote, []);
    expect(filasDe(hora).map((f) => f.texto)).toContain(RECORTE);
  });
});

describe("hasta dónde llega", () => {
  const esquina = { lat: -33, lon: -60.9 };
  const lote = [esquina, desplazar(esquina, 200, 90), desplazar(desplazar(esquina, 200, 90), 200, 180), desplazar(esquina, 200, 180)];
  const clima: HoraClima = {
    hora: "2026-11-29T08:00",
    viento: 8,
    direccion: 0,
    rafagas: 12,
    rafagasParcial: false,
    temperatura: 22,
    humedad: 62,
    gradiente: -1,
    lluvia: 0,
    lluviaParcial: false,
    esDeDia: true,
  };
  const terrestre = { equipo: "autopropulsado" as const, altura: 0.5, gota: "media" as const };

  it("dice el alcance y hacia dónde va", () => {
    expect(textoDeAlcance(evaluarHora(clima, terrestre, lote, []))).toMatch(/^Alcance estimado: unos \d+.m hacia el S\.$/);
  });

  it("sin lote invita a marcarlo", () => {
    expect(textoDeAlcance(evaluarHora(clima, terrestre, [], []))).toMatch(/Marcá el lote para ver la zona en el mapa\.$/);
  });

  it("en dron lo marca como aproximado", () => {
    expect(textoDeAlcance(evaluarHora(clima, { equipo: "dron", altura: 3, gota: "fina" }, lote, []))).toContain("(aproximado)");
  });

  it("explica por qué no hay zona", () => {
    expect(textoDeAlcance(evaluarHora({ ...clima, viento: 2 }, terrestre, lote, []))).toMatch(/^Con calma no se dibuja zona/);
    expect(textoDeAlcance(evaluarHora({ ...clima, direccion: null }, terrestre, lote, []))).toMatch(
      /^Sin dato de dirección del viento: no se puede dibujar la zona\. Alcance estimado: unos/,
    );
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

  it("la distancia se escribe redondeada, siempre con «unos»", () => {
    expect(textoDeDistancia(68)).toMatch(/^unos 70.m$/);
    expect(textoDeDistancia(2640)).toMatch(/^unos 2\.600.m$/);
  });

  it("la distancia de un punto al lote no se redondea a decenas ni llega a cero", () => {
    expect(metrosDelLote(123.9)).toMatch(/^123.m$/);
    expect(metrosDelLote(0.2)).toMatch(/^1.m$/);
  });

  it("los litros que no llegan se escriben con la precisión que tienen", () => {
    expect(litros(0.0004)).toBe("menos de 0,1");
    expect(litros(0.064)).toBe("6,4");
    expect(litros(0.3)).toBe("unos 30");
  });

  // Entre la altura y su unidad va un espacio que no se parte, para que no queden en dos renglones.
  it("la configuración se resume en una línea", () => {
    expect(textoDeConfiguracion({ equipo: "autopropulsado", altura: 0.5, gota: "media" })).toBe(
      "Autopropulsado · 0,5 m · gota media",
    );
    expect(textoDeConfiguracion({ equipo: "dron", altura: 3, gota: "fina" })).toBe("Dron · 3 m · gota fina");
  });

  it("avisa cuando el aplicador movió la altura o la gota", () => {
    expect(textoDeConfiguracion({ equipo: "autopropulsado", altura: 1, gota: "fina" })).toBe(
      "Autopropulsado (personalizado) · 1 m · gota fina",
    );
  });
});

describe("la franja para aplicar", () => {
  const base: HoraClima = {
    hora: "2026-11-29T08:00",
    viento: 8,
    direccion: 0,
    rafagas: 12,
    rafagasParcial: false,
    temperatura: 22,
    humedad: 62,
    gradiente: -1,
    lluvia: 0,
    lluviaParcial: false,
    esDeDia: true,
  };
  const config = { equipo: "autopropulsado" as const, altura: 0.5, gota: "media" as const };
  const horas = (climas: Partial<HoraClima>[]) =>
    climas.map((c, i) => evaluarHora({ ...base, hora: `2026-11-29T${String(8 + i).padStart(2, "0")}:00`, ...c }, config, [], []));

  it("sin ventana lo dice, con las horas que hay", () => {
    expect(textoDeVentana(null, horas([{ lluvia: 3 }]))).toEqual({
      titulo: "No hay dos horas seguidas para aplicar en las próximas 1 horas.",
      detalle: "",
    });
  });

  it("si faltan datos no los llama rojo", () => {
    expect(textoDeVentana(null, horas([{ viento: null }, { viento: null }])).detalle).toBe(
      "En algunas horas el pronóstico no trae datos: no se pueden evaluar.",
    );
  });

  it("una franja verde se nombra como la mejor ventana", () => {
    const franja = textoDeVentana({ desde: 0, hasta: 2, nivel: "ok" }, horas([{}, {}]));
    expect(franja.titulo).toMatch(/^Mejor ventana: /);
    expect(franja.detalle).toBe("");
  });

  it("una franja moderada dice por qué, y que no hay dos horas favorables seguidas", () => {
    const franja = textoDeVentana({ desde: 0, hasta: 2, nivel: "precaucion" }, horas([{ rafagas: 25 }, { rafagas: 25 }]));
    expect(franja.titulo).toBe("No hay dos horas favorables seguidas.");
    expect(franja.detalle).toContain("moderada por ráfagas");
  });

  it("si no llegó el dato de la inversión, la franja dice que falta y no que hay una posible inversión", () => {
    const sinDato = textoDeVentana({ desde: 0, hasta: 2, nivel: "precaucion" }, horas([{ gradiente: null }, { gradiente: null }]));
    expect(sinDato.detalle).toContain("moderada por falta de dato de inversión térmica");
    const posible = textoDeVentana({ desde: 0, hasta: 2, nivel: "precaucion" }, horas([{ viento: 7, gradiente: 1 }, { viento: 7, gradiente: 1 }]));
    expect(posible.detalle).toContain("moderada por posible inversión térmica");
  });

  it("una franja con horas de noche lo advierte", () => {
    const franja = textoDeVentana({ desde: 0, hasta: 2, nivel: "ok" }, horas([{}, { esDeDia: false }]));
    expect(franja.detalle).toMatch(/^Incluye horas de noche/);
  });
});

describe("rótulos de los tres niveles", () => {
  it("son los de AgroConnect: favorables, moderadas y marginales", () => {
    expect(TITULO.ok).toBe("Condiciones favorables");
    expect(TITULO.precaucion).toBe("Condiciones moderadas");
    expect(TITULO.no).toBe("Condiciones marginales");
  });
});
