import { describe, expect, it } from "vitest";
import { LOTE_DE_EJEMPLO, PUNTOS_DE_EJEMPLO } from "./ejemplo";
import { horaLocal, tieneLoMinimo } from "./pronostico";
import { CLAVE_DEL_EJEMPLO, esLoteDeEjemplo, pronosticoDeEjemplo, usaDatosDeEjemplo } from "./pronosticoDeEjemplo";
import { PERFIL_DE_EJEMPLO, TIEMPO_DE_EJEMPLO } from "./tiempoDeEjemplo";
import { configuracionInicial } from "@/motor/equipos";
import { evaluarHora } from "@/motor/hora";
import type { ClaseGota } from "@/motor/tipos";
import { mejorVentana } from "@/motor/ventana";

/** Un momento cualquiera, a esa hora de Zavalla. Las 0 de Zavalla son las 3 UTC. */
const aLas = (hora: number) => new Date(Date.UTC(2027, 2, 10, hora + 3, 25));

describe("tiempo de ejemplo guardado", () => {
  it("son 96 horas completas: cuatro días enteros, cada uno desde las 0", () => {
    const { time, ...series } = TIEMPO_DE_EJEMPLO.hourly;
    expect(time).toHaveLength(96);
    for (const dia of [0, 1, 2, 3]) {
      const fecha = time[dia * 24].slice(0, 10);
      expect(time[dia * 24].slice(11)).toBe("00:00");
      expect(time[dia * 24 + 23]).toBe(`${fecha}T23:00`);
    }
    const { temperature_2m, temperature_80m } = PERFIL_DE_EJEMPLO.hourly;
    for (const serie of [...Object.values(series), temperature_2m, temperature_80m]) {
      expect(serie).toHaveLength(96);
      expect(serie.every((valor) => valor !== null)).toBe(true);
    }
  });
});

describe("pronóstico de ejemplo", () => {
  it("empieza en la hora en curso y trae 72 horas, sea la hora que sea", () => {
    for (let hora = 0; hora < 24; hora++) {
      const ahora = aLas(hora);
      const pronostico = pronosticoDeEjemplo(ahora);
      expect(pronostico.horas).toHaveLength(72);
      expect(pronostico.horas[0].hora).toBe(horaLocal(ahora, -10800));
      expect(pronostico.horas.every(tieneLoMinimo)).toBe(true);
      expect(pronostico.traido).toBe(ahora.toISOString());
    }
  });

  it("se alinea por la hora del día: la tarde cae de tarde y la madrugada, de madrugada", () => {
    const { temperature_2m } = TIEMPO_DE_EJEMPLO.hourly;
    const { horas } = pronosticoDeEjemplo(aLas(13));

    expect(horas[0].hora).toBe("2027-03-10T13:00");
    expect(horas[0].esDeDia).toBe(true);
    expect(horas[0].temperatura).toBe(temperature_2m[13]);

    // Trece horas después son las 2 de la madrugada del día siguiente.
    expect(horas[13].hora).toBe("2027-03-11T02:00");
    expect(horas[13].esDeDia).toBe(false);
    expect(horas[13].temperatura).toBe(temperature_2m[26]);
  });

  it("muestra al menos una ventana verde, empiece a la hora que empiece", () => {
    const config = configuracionInicial("autopropulsado");
    for (let hora = 0; hora < 24; hora++) {
      const colores = pronosticoDeEjemplo(aLas(hora)).horas.map(
        (clima) => evaluarHora(clima, config, LOTE_DE_EJEMPLO, PUNTOS_DE_EJEMPLO).color,
      );
      expect(mejorVentana(colores)?.nivel).toBe("ok");
    }
  });
});

describe("lo que muestra el ejemplo", () => {
  const evaluar = (gota: ClaseGota) =>
    pronosticoDeEjemplo(aLas(18)).horas.map((clima) =>
      evaluarHora(clima, { equipo: "autopropulsado", altura: 0.5, gota }, LOTE_DE_EJEMPLO, PUNTOS_DE_EJEMPLO),
    );

  it("tiene de todo: horas favorables, marginales y no recomendadas, y menos de la mitad en rojo", () => {
    const colores = evaluar("fina").map((h) => h.color);
    const rojas = colores.filter((c) => c === "no").length;
    expect(colores).toContain("ok");
    expect(colores).toContain("precaucion");
    expect(rojas).toBeGreaterThan(0);
    expect(rojas).toBeLessThan(colores.length / 2);
  });

  it("con gota fina hay horas rojas solo porque la deriva llega a las casas, y con gota gruesa dejan de serlo", () => {
    const fina = evaluar("fina");
    const gruesa = evaluar("gruesa");
    const soloPorElPunto = fina.flatMap((h, i) => (h.color === "no" && h.semaforo.nivel !== "no" ? [i] : []));

    expect(soloPorElPunto.length).toBeGreaterThan(0);
    for (const i of soloPorElPunto) {
      expect(fina[i].alcanzados.map((a) => a.punto.id)).toContain("casas-norte");
      expect(gruesa[i].color).not.toBe("no");
    }
  });
});

describe("cuándo se usan los datos de ejemplo", () => {
  it("en el lote de ejemplo, si el pedido falló y no hay un pronóstico real", () => {
    expect(usaDatosDeEjemplo(CLAVE_DEL_EJEMPLO, false, true)).toBe(true);
  });

  it("nunca si hay un pronóstico real, ni si el pedido todavía no falló", () => {
    expect(usaDatosDeEjemplo(CLAVE_DEL_EJEMPLO, true, true)).toBe(false);
    expect(usaDatosDeEjemplo(CLAVE_DEL_EJEMPLO, false, false)).toBe(false);
  });

  it("nunca en el lote de un aplicador, aunque no haya pronóstico", () => {
    expect(usaDatosDeEjemplo("-33.020,-60.877", false, true)).toBe(false);
    expect(usaDatosDeEjemplo("", false, true)).toBe(false);
  });

  it("en una demostración el lote de ejemplo los usa siempre, y un lote propio nunca", () => {
    expect(usaDatosDeEjemplo(CLAVE_DEL_EJEMPLO, false, false, true)).toBe(true);
    expect(usaDatosDeEjemplo(CLAVE_DEL_EJEMPLO, true, false, true)).toBe(true);
    expect(usaDatosDeEjemplo("-33.020,-60.877", false, true, true)).toBe(false);
  });
});

describe("cuál es el lote de ejemplo", () => {
  it("se reconoce esquina por esquina, no por su centro", () => {
    expect(esLoteDeEjemplo(LOTE_DE_EJEMPLO)).toBe(true);
    expect(esLoteDeEjemplo(JSON.parse(JSON.stringify(LOTE_DE_EJEMPLO)))).toBe(true);
    const centro = {
      lat: LOTE_DE_EJEMPLO.reduce((s, p) => s + p.lat, 0) / LOTE_DE_EJEMPLO.length,
      lon: LOTE_DE_EJEMPLO.reduce((s, p) => s + p.lon, 0) / LOTE_DE_EJEMPLO.length,
    };
    const achicado = LOTE_DE_EJEMPLO.map((p) => ({
      lat: centro.lat + (p.lat - centro.lat) / 10,
      lon: centro.lon + (p.lon - centro.lon) / 10,
    }));
    expect(esLoteDeEjemplo(achicado)).toBe(false);
    expect(esLoteDeEjemplo([])).toBe(false);
  });
});
