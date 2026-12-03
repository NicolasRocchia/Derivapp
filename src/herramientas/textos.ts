import type { CargasDeVuelo } from "./autonomia";
import type { PlanDeCaldo } from "./caldo";
import { ESPACIO, simple } from "./numeros";

const DESVIO_BUENO = 5;
const DESVIO_TOLERABLE = 10;

export const litros = (valor: number) => `${simple(valor, 1)}${ESPACIO}L`;

export function cargasDeCaldo(plan: PlanDeCaldo): string {
  const llenos = plan.tanquesLlenos === 1 ? "1 tanque lleno" : `${plan.tanquesLlenos} tanques llenos`;
  const ultimo = litros(plan.litrosUltimoTanque);
  if (plan.tanquesLlenos === 0) return `Un solo tanque, con ${ultimo}`;
  return plan.litrosUltimoTanque > 0 ? `${llenos} y uno de ${ultimo}` : llenos;
}

export function cargasPorVuelo({ vuelosCompletos, litrosPorVueloCompleto, litrosUltimoVuelo }: CargasDeVuelo): string {
  const completo = litros(litrosPorVueloCompleto);
  const ultimo = litros(litrosUltimoVuelo);
  if (vuelosCompletos === 0) return `Un solo vuelo, con ${ultimo}.`;
  if (litrosUltimoVuelo === 0) {
    return vuelosCompletos === 1 ? `Un solo vuelo, con ${completo}.` : `${vuelosCompletos} vuelos de ${completo} cada uno.`;
  }
  return vuelosCompletos === 1
    ? `1 vuelo de ${completo} y un último de ${ultimo}.`
    : `${vuelosCompletos} vuelos de ${completo} y un último de ${ultimo}.`;
}

export function duracion(minutos: number): string {
  const total = Math.round(minutos);
  return total < 60
    ? `${total}${ESPACIO}min`
    : `${Math.floor(total / 60)}${ESPACIO}h${ESPACIO}${total % 60}${ESPACIO}min`;
}

export function textoDeDesvio(desvio: number): string {
  const cuanto = simple(Math.abs(desvio), 1);
  if (cuanto === "0") return "Justo lo buscado.";
  return `${cuanto}${ESPACIO}% ${desvio > 0 ? "de más" : "de menos"}.`;
}

export function nivelDeDesvio(desvio: number): "ok" | "precaucion" | "no" {
  const absoluto = Math.abs(desvio);
  return absoluto <= DESVIO_BUENO ? "ok" : absoluto <= DESVIO_TOLERABLE ? "precaucion" : "no";
}
