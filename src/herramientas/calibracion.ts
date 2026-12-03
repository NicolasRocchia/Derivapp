// 600 lleva km/h × m a hectáreas por minuto: 1 km/h × 1 m = 1000 m²/h = 1/600 ha/min.
const DIVISOR_HECTAREAS_POR_MINUTO = 600;

export function caudalPorMinuto(litrosPorHectarea: number, velocidad: number, ancho: number): number {
  return (litrosPorHectarea * velocidad * ancho) / DIVISOR_HECTAREAS_POR_MINUTO;
}

export function volumenAplicado(caudal: number, velocidad: number, ancho: number): number {
  return (caudal * DIVISOR_HECTAREAS_POR_MINUTO) / (velocidad * ancho);
}

export function desvioPorcentual(buscado: number, real: number): number {
  return ((real - buscado) / buscado) * 100;
}
