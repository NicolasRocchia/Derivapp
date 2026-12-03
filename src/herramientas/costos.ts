export function costoPorHectarea(costoDelDron: number, viaticoPorKm: number, km: number, hectareas: number): number {
  return costoDelDron + (viaticoPorKm * km) / hectareas;
}

export function gananciaPorHectarea(
  cobro: number,
  costoDelDron: number,
  viaticoPorKm: number,
  km: number,
  hectareas: number,
): number {
  return cobro - costoPorHectarea(costoDelDron, viaticoPorKm, km, hectareas);
}

export function hectareasDeEquilibrio(cobro: number, costoDelDron: number, viaticoPorKm: number, km: number): number | null {
  const margen = cobro - costoDelDron;
  return margen > 0 ? (viaticoPorKm * km) / margen : null;
}
