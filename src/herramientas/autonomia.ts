export interface PlanDeVuelo {
  hectareasPorHora: number;
  hectareasPorTanque: number;
  hectareasPorBateria: number;
  hectareasPorVuelo: number;
  limita: "tanque" | "bateria";
  vuelos: number;
  minutosDeVuelo: number;
  litrosTotales: number;
}

export interface CargasDeVuelo {
  vuelosCompletos: number;
  litrosPorVueloCompleto: number;
  litrosUltimoVuelo: number;
}

const MAXIMO_DE_VUELOS = 10_000;
const TOLERANCIA = 1e-9;

export function planDeVuelo(
  tanque: number,
  litrosPorHectarea: number,
  velocidad: number,
  ancho: number,
  minutosDeBateria: number,
  hectareas: number,
): PlanDeVuelo | null {
  if ([tanque, litrosPorHectarea, velocidad, ancho, minutosDeBateria, hectareas].some((v) => !(v > 0))) return null;

  const hectareasPorHora = (velocidad * ancho) / 10;
  const porTanque = tanque / litrosPorHectarea;
  const porBateria = (hectareasPorHora * minutosDeBateria) / 60;
  const porVuelo = Math.min(porTanque, porBateria);
  if (hectareas / porVuelo > MAXIMO_DE_VUELOS) return null;

  return {
    hectareasPorHora,
    hectareasPorTanque: porTanque,
    hectareasPorBateria: porBateria,
    hectareasPorVuelo: porVuelo,
    limita: porTanque <= porBateria ? "tanque" : "bateria",
    vuelos: Math.ceil(hectareas / porVuelo - TOLERANCIA),
    minutosDeVuelo: (hectareas / hectareasPorHora) * 60,
    litrosTotales: litrosPorHectarea * hectareas,
  };
}

// El último vuelo cubre lo que queda: cargarlo como los demás prepara caldo de más.
export function cargasDeVuelo(tanque: number, litrosPorHectarea: number, plan: PlanDeVuelo): CargasDeVuelo {
  const porVueloCompleto = Math.min(tanque, plan.hectareasPorVuelo * litrosPorHectarea);
  const vuelosCompletos = Math.floor(plan.litrosTotales / porVueloCompleto + TOLERANCIA);
  const resto = plan.litrosTotales - vuelosCompletos * porVueloCompleto;
  return { vuelosCompletos, litrosPorVueloCompleto: porVueloCompleto, litrosUltimoVuelo: resto < 0.0001 ? 0 : resto };
}
