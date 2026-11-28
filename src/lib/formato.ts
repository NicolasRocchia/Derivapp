const CARDINALES = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];

/** Rumbo en grados a punto cardinal: 0 es N, 90 es E. */
export function cardinal(grados: number): string {
  return CARDINALES[Math.round((((grados % 360) + 360) % 360) / 45) % 8];
}

/** Número con coma decimal, como se escribe acá. */
export function numero(valor: number, decimales = 0): string {
  return valor.toLocaleString("es-AR", { maximumFractionDigits: decimales });
}

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** Parte una hora local "2026-11-29T08:00" en lo que se muestra. */
export function partesDeHora(iso: string): { fecha: string; dia: string; diaDelMes: number; hora: number } {
  const [fecha, reloj] = iso.split("T");
  const [anio, mes, diaDelMes] = fecha.split("-").map(Number);
  const dia = DIAS[new Date(Date.UTC(anio, mes - 1, diaDelMes)).getUTCDay()];
  return { fecha, dia, diaDelMes, hora: Number(reloj.slice(0, 2)) };
}

/** "dom 29, 8 h" */
export function etiquetaDeHora(iso: string): string {
  const { dia, diaDelMes, hora } = partesDeHora(iso);
  return `${dia} ${diaDelMes}, ${hora} h`;
}

/** Un bloque de horas: "dom de 7 a 10 h", o "sáb 22 h a dom 2 h" si cruza la medianoche. */
export function etiquetaDeBloque(primera: string, ultima: string): string {
  const a = partesDeHora(primera);
  const b = partesDeHora(ultima);
  const fin = (b.hora + 1) % 24;
  if (a.fecha === b.fecha && fin !== 0) return `${a.dia} de ${a.hora} a ${fin} h`;
  if (a.fecha === b.fecha) return `${a.dia} de ${a.hora} a 24 h`;
  return `${a.dia} ${a.hora} h a ${b.dia} ${fin} h`;
}
