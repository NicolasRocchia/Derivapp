import { cardinal, etiquetaDeBloque, numero, partesDeHora } from "@/lib/formato";
import { claseDeGota, configuracionInicial, EQUIPOS } from "@/motor/equipos";
import type { HoraEvaluada } from "@/motor/hora";
import type { Inversion, Variable } from "@/motor/semaforo";
import type { Configuracion, Nivel } from "@/motor/tipos";
import type { Ventana } from "@/motor/ventana";

/**
 * Lo que dice el cartel según el color de la hora. Describe las condiciones, no da
 * permiso: la decisión de aplicar es del aplicador, con su receta y su ordenanza.
 */
export const TITULO: Record<Nivel, string> = {
  ok: "Condiciones favorables",
  precaucion: "Condiciones moderadas",
  "sin-datos": "Sin datos",
  no: "Condiciones marginales",
};

export const CARTEL: Record<Nivel, string> = {
  ok: "border-ok bg-ok/10",
  precaucion: "border-precaucion bg-precaucion/10",
  "sin-datos": "border-texto-suave bg-texto-suave/10",
  no: "border-no bg-no/10",
};

export const FONDO: Record<Nivel, string> = {
  ok: "bg-ok",
  precaucion: "bg-precaucion",
  "sin-datos": "bg-texto-suave",
  no: "bg-no",
};

const NOMBRE_DE_VARIABLE: Record<Variable, string> = {
  viento: "viento",
  rafagas: "ráfagas",
  deltaT: "Delta T",
  lluvia: "precipitación",
  inversion: "inversión térmica",
  direccion: "sin dirección del viento",
  datos: "sin datos del pronóstico",
};

export const AVISO_DE_ORDENANZA =
  "Esta estimación no mide la distancia mínima que fija tu ordenanza para los puntos sensibles. Revisala antes de aplicar: que acá no dé rojo no es un permiso.";

export const RECORTE = "El alcance se recortó a 2.000 m: más allá de esa distancia no se evaluó.";

const PUNTOS_SIN_REVISAR = "Sin zona no se puede saber si la deriva alcanza los puntos cargados fuera del lote.";

export function descargo(config: Configuracion): string {
  return EQUIPOS[config.equipo].aereo
    ? "Estimación orientativa y aproximada: no hay ensayos que midan con esta precisión hasta dónde llega la deriva de este equipo. No distingue productos ni ve cortinas de árboles o relieve. No reemplaza la evaluación de un Ing. Agrónomo ni las distancias de la ordenanza."
    : "Estimación orientativa: distancia a la que llegaría cerca de una milésima de la dosis, según ensayos publicados de deriva y el clima informado. No distingue productos ni ve cortinas de árboles o relieve. No reemplaza la evaluación de un Ing. Agrónomo ni las distancias de la ordenanza.";
}

/**
 * Por qué la hora tiene ese color, en pocas palabras, para decirlo en el cartel. Solo entra lo
 * que pesa tanto como el color de la hora. Vacío si la hora es verde.
 */
export function causasDe(hora: HoraEvaluada): string {
  if (hora.color === "ok") return "";
  const causas: string[] = [];
  if (hora.color === "no" && hora.alcanzados.length > 0) causas.push("la deriva llega a un punto sensible");
  for (const motivo of hora.semaforo.motivos) {
    if (motivo.nivel === hora.color) causas.push(NOMBRE_DE_VARIABLE[motivo.variable]);
  }
  if (hora.color === "precaucion" && hora.puntosSinRevisar && hora.sinZona !== "sin-direccion") {
    causas.push("puntos sin revisar");
  }
  if (hora.color === "precaucion" && hora.alcance?.recortado) causas.push("alcance de más de 2.000 m");
  return [...new Set(causas)].join(" · ");
}

/**
 * Redondea los metros para no aparentar una precisión que el modelo no tiene:
 * 68 pasa a 70, 152 a 150 y 2.640 a 2.600.
 */
export function redondearMetros(metros: number): number {
  if (metros < 10) return Math.round(metros);
  if (metros < 100) return Math.round(metros / 5) * 5;
  if (metros < 1000) return Math.round(metros / 10) * 10;
  return Math.round(metros / 100) * 100;
}

export function textoDeDistancia(metros: number): string {
  return `unos ${numero(redondearMetros(metros))} m`;
}

/** La distancia de un punto al lote, sin redondear a decenas: "a 120 m". El redondeo nunca la acerca a cero. */
export function metrosDelLote(distancia: number): string {
  return `${numero(Math.max(1, Math.floor(distancia)))} m`;
}

export function litros(fraccion: number): string {
  const valor = fraccion * 100;
  if (valor < 0.1) return "menos de 0,1";
  return `${valor < 10 ? "" : "unos "}${numero(valor, valor < 10 ? 1 : 0)}`;
}

/** Hasta dónde llega la deriva y hacia dónde, o por qué no se dibuja zona. */
export function textoDeAlcance(hora: HoraEvaluada): string {
  const { alcance, rumboDeriva, sinZona } = hora;
  const aproximado = alcance?.aproximado ? " (aproximado)" : "";
  switch (sinZona) {
    case "sin-datos":
      return "El pronóstico no trae datos para esta hora.";
    case "calma":
      return "Con calma no se dibuja zona: la deriva queda flotando, sin dirección.";
    case "inversion":
      return "Con inversión térmica probable no se dibuja zona: la deriva puede viajar lejos en cualquier dirección.";
    case "inversion-sin-descartar":
      return "Sin dato para descartar una inversión térmica no se dibuja zona: la deriva podría viajar lejos en cualquier dirección.";
    case "sin-direccion":
      return `Sin dato de dirección del viento: no se puede dibujar la zona. Alcance estimado: ${textoDeDistancia(alcance!.metros)}${aproximado}.`;
    default: {
      const texto = `Alcance estimado: ${textoDeDistancia(alcance!.metros)}${aproximado} hacia el ${cardinal(rumboDeriva!)}.`;
      return sinZona === "sin-lote" ? `${texto} Marcá el lote para ver la zona en el mapa.` : texto;
    }
  }
}

/** Una fila de la lista de la hora: lo que alcanza, las advertencias y cada variable del clima. */
export interface Fila {
  nivel: Nivel;
  texto: string;
}

export function filasDe(hora: HoraEvaluada): Fila[] {
  const filas: Fila[] = hora.alcanzados.map(({ punto, distancia }) => ({
    nivel: "no",
    texto:
      distancia > 0
        ? `La zona de deriva alcanza ${punto.nombre}, a ${metrosDelLote(distancia)} del lote.`
        : `${punto.nombre} está dentro del lote: la aplicación lo alcanza con cualquier viento.`,
  }));
  if (hora.alcance?.recortado) filas.push({ nivel: "precaucion", texto: RECORTE });
  if (hora.puntosSinRevisar && hora.sinZona !== "sin-direccion" && hora.sinZona !== "sin-datos") {
    filas.push({ nivel: "precaucion", texto: PUNTOS_SIN_REVISAR });
  }
  const orden: Record<Nivel, number> = { no: 0, "sin-datos": 1, precaucion: 2, ok: 3 };
  const motivos = [...hora.semaforo.motivos].sort((a, b) => orden[a.nivel] - orden[b.nivel]);
  return [...filas, ...motivos.map((m) => ({ nivel: m.nivel, texto: m.texto }))];
}

/** La frase principal de la hora. */
export function titularDe(hora: HoraEvaluada, hayPuntos: boolean): string {
  const primero = hora.alcanzados[0];
  if (primero) {
    return primero.distancia > 0
      ? `La deriva estimada alcanza ${primero.punto.nombre}, a ${metrosDelLote(primero.distancia)} del lote.`
      : `${primero.punto.nombre} está dentro del lote.`;
  }
  if (hora.color === "sin-datos") return "El pronóstico no trae datos para esta hora.";
  if (hora.color === "ok") {
    return hayPuntos && !hora.puntosSinRevisar
      ? "El clima acompaña y la deriva estimada no alcanza ningún punto cargado."
      : "El clima acompaña.";
  }
  return filasDe(hora).find((f) => f.nivel === hora.color)?.texto ?? "";
}

/** "Autopropulsado · 0,5 m · gota media", con la marca de personalizado si se movió algo. */
export function textoDeConfiguracion(config: Configuracion): string {
  const inicial = configuracionInicial(config.equipo);
  const personalizado = inicial.altura !== config.altura || inicial.gota !== config.gota ? " (personalizado)" : "";
  // El espacio entre el número y la unidad no se parte: "0,5" no puede quedar en un renglón y "m" en otro.
  return `${EQUIPOS[config.equipo].nombre}${personalizado} · ${numero(config.altura, 1)} m · gota ${claseDeGota(config.gota).nombre.toLowerCase()}`;
}

const NOMBRE_EN_LA_VENTANA: Partial<Record<Variable, string>> = {
  viento: "viento",
  rafagas: "ráfagas",
  deltaT: "Delta T",
  lluvia: "lluvia",
  inversion: "posible inversión térmica",
  direccion: "falta de dirección del viento",
};

function nombreEnLaVentana(variable: Variable, inversion: Inversion): string | undefined {
  return variable === "inversion" && inversion === "sin-dato"
    ? "falta de dato de inversión térmica"
    : NOMBRE_EN_LA_VENTANA[variable];
}

export interface TextoDeVentana {
  titulo: string;
  detalle: string;
}

/**
 * La franja para aplicar. Una franja sin horas favorables se nombra con su estado y su motivo:
 * "la mejor" a secas se recuerda como un permiso.
 */
export function textoDeVentana(ventana: Ventana | null, horas: HoraEvaluada[]): TextoDeVentana {
  if (horas.length === 0) return { titulo: "", detalle: "" };
  if (!ventana) {
    const faltanDatos = horas.some((h) => h.color === "sin-datos");
    return {
      titulo: `No hay dos horas seguidas para aplicar en las próximas ${horas.length} horas.`,
      detalle: faltanDatos ? "En algunas horas el pronóstico no trae datos: no se pueden evaluar." : "",
    };
  }
  const franja = horas.slice(ventana.desde, ventana.hasta);
  const bloque = etiquetaDeBloque(franja[0].clima.hora, franja[franja.length - 1].clima.hora);
  const noche = franja.some((h) => !h.clima.esDeDia)
    ? "Incluye horas de noche: comprobá en el lote que no haya inversión térmica antes de aplicar."
    : "";
  if (ventana.nivel === "ok") return { titulo: `Mejor ventana: ${bloque}`, detalle: noche };

  const cuenta = new Map<string, number>();
  for (const h of franja) {
    for (const m of h.semaforo.motivos) {
      const nombre = nombreEnLaVentana(m.variable, h.semaforo.inversion);
      if (m.nivel === "precaucion" && nombre) cuenta.set(nombre, (cuenta.get(nombre) ?? 0) + 1);
    }
  }
  const causas = [...cuenta.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([nombre]) => nombre);
  const porque = causas.length > 0 ? ` por ${causas.join(" y ")}` : "";

  // Una hora verde suelta no alcanza para una ventana, pero se ve en la tira: el texto la nombra.
  const sueltas = horas.filter((h) => h.color === "ok");
  let nota = "";
  if (sueltas.length > 0) {
    const { dia, hora } = partesDeHora(sueltas[0].clima.hora);
    const cuando = `${dia} a las ${hora} h`;
    nota = sueltas.length === 1 ? `Única hora favorable: ${cuando}. ` : `Hay horas favorables sueltas, la primera ${cuando}. `;
  }
  const cantidad = ventana.hasta - ventana.desde;
  return {
    titulo: "No hay dos horas favorables seguidas.",
    detalle: `${nota}Franja sin rojo más larga y cercana: ${bloque} (${cantidad} horas), moderada${porque}.${noche ? ` ${noche}` : ""}`,
  };
}
