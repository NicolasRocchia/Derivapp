export function porHectarea(cada100Litros: number, litrosPorHectarea: number): number {
  return (cada100Litros * litrosPorHectarea) / 100;
}

export function cada100Litros(porHa: number, litrosPorHectarea: number): number {
  return (porHa * 100) / litrosPorHectarea;
}

export function porcentajeDelCaldo(ccCada100Litros: number): number {
  return ccCada100Litros / 1000;
}
