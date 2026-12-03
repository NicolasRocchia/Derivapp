export const UNIDADES_DE_DOSIS = ["L/ha", "cc/ha", "kg/ha", "g/ha", "cc/100 L", "g/100 L"] as const;
export type UnidadDeDosis = (typeof UNIDADES_DE_DOSIS)[number];

export interface DosisDeProducto {
  nombre: string;
  dosis: number;
  unidad: UnidadDeDosis;
}

export interface CantidadesDeProducto {
  nombre: string;
  unidad: UnidadDeDosis;
  porTanqueLleno: number;
  ultimoTanque: number;
  total: number;
}

export interface PlanDeCaldo {
  hectareasPorTanque: number;
  litrosTotales: number;
  tanquesLlenos: number;
  litrosUltimoTanque: number;
  aguaPorTanqueLleno: number;
  aguaUltimoTanque: number;
  productosExcedenElVolumen: boolean;
  productos: CantidadesDeProducto[];
}

const MAXIMO_DE_TANQUES = 10_000;
// La coma flotante deja restos como 1e-13 L: sin esta tolerancia aparecería un último tanque vacío.
const TOLERANCIA = 1e-9;

function cantidadPara(producto: DosisDeProducto, litrosDeCarga: number, litrosPorHectarea: number): number {
  return producto.unidad === "cc/100 L" || producto.unidad === "g/100 L"
    ? (producto.dosis * litrosDeCarga) / 100
    : (producto.dosis * litrosDeCarga) / litrosPorHectarea;
}

function litrosDeLiquido(unidad: UnidadDeDosis, cantidad: number): number {
  if (unidad === "L/ha") return cantidad;
  if (unidad === "cc/ha" || unidad === "cc/100 L") return cantidad / 1000;
  return 0;
}

export function planDeCaldo(
  tanque: number,
  litrosPorHectarea: number,
  hectareas: number,
  productos: DosisDeProducto[],
): PlanDeCaldo | null {
  if (!(tanque > 0) || !(litrosPorHectarea > 0) || !(hectareas > 0)) return null;

  const litrosTotales = litrosPorHectarea * hectareas;
  if (litrosTotales / tanque > MAXIMO_DE_TANQUES) return null;

  const tanquesLlenos = Math.floor(litrosTotales / tanque + TOLERANCIA);
  const resto = litrosTotales - tanquesLlenos * tanque;
  const litrosUltimoTanque = resto > TOLERANCIA * tanque ? resto : 0;

  const cantidades = productos.map((p) => ({
    nombre: p.nombre,
    unidad: p.unidad,
    porTanqueLleno: cantidadPara(p, tanque, litrosPorHectarea),
    ultimoTanque: cantidadPara(p, litrosUltimoTanque, litrosPorHectarea),
    total: cantidadPara(p, litrosTotales, litrosPorHectarea),
  }));

  const sumar = (de: (c: CantidadesDeProducto) => number) =>
    cantidades.reduce((suma, c) => suma + litrosDeLiquido(c.unidad, de(c)), 0);
  const aguaPorTanqueLleno = tanque - sumar((c) => c.porTanqueLleno);
  const aguaUltimoTanque = litrosUltimoTanque - sumar((c) => c.ultimoTanque);

  return {
    hectareasPorTanque: tanque / litrosPorHectarea,
    litrosTotales,
    tanquesLlenos,
    litrosUltimoTanque,
    aguaPorTanqueLleno: Math.max(0, aguaPorTanqueLleno),
    aguaUltimoTanque: Math.max(0, aguaUltimoTanque),
    productosExcedenElVolumen: aguaPorTanqueLleno < -TOLERANCIA || aguaUltimoTanque < -TOLERANCIA,
    productos: cantidades,
  };
}
