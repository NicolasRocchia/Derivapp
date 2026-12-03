import { ALCANCE_MAXIMO_METROS } from "./alcance";
import { areaConSigno, esAnilloSimple } from "./plano";
import type { XY } from "./plano";

/*
 * El barrido edge-v2 de AgroConnect (DriftSweep): cada borde del lote que mira hacia la deriva
 * se corre por todos los rumbos del sector, y la unión de esas piezas con el lote es la zona.
 * Rumbos en grados desde el norte, hacia donde va la deriva.
 */

export const EXCESO_MAXIMO_ARCO_METROS = 0.5;

function direccion(rumbo: number, radio: number): XY {
  const r = (rumbo * Math.PI) / 180;
  return { x: radio * Math.sin(r), y: radio * Math.cos(r) };
}

function validar(alcance: number, semiapertura: number): void {
  if (!Number.isFinite(alcance) || alcance <= 0) throw new RangeError("El alcance tiene que ser un número positivo.");
  if (!Number.isFinite(semiapertura) || semiapertura < 0 || semiapertura > 90) {
    throw new RangeError("La semiapertura va de 0 a 90 grados.");
  }
}

/**
 * El sector sin su origen, con el arco aproximado por fuera: extremos exactos y vértices intermedios
 * en el corte de las tangentes, con un exceso radial de hasta 0,5 m. Los rumbos se fijan con el
 * alcance máximo y solo escala el radio: si cambiaran con el alcance, más viento podría sacar
 * un punto alcanzado.
 */
export function desplazamientosDelSector(rumbo: number, alcance: number, semiapertura: number): XY[] {
  validar(alcance, semiapertura);
  if (semiapertura === 0) return [direccion(rumbo, alcance)];

  const radioDeDiscretizacion = Math.max(alcance, ALCANCE_MAXIMO_METROS);
  const pasoMaximo =
    ((2 * Math.acos(radioDeDiscretizacion / (radioDeDiscretizacion + EXCESO_MAXIMO_ARCO_METROS))) * 180) / Math.PI;
  const tramos = Math.max(1, Math.ceil((2 * semiapertura) / pasoMaximo));
  const paso = (2 * semiapertura) / tramos;
  const radioExterior = alcance / Math.cos(((paso / 2) * Math.PI) / 180);

  const desplazamientos = [direccion(rumbo - semiapertura, alcance)];
  for (let j = 0; j < tramos; j++) {
    desplazamientos.push(direccion(rumbo - semiapertura + paso * (j + 0.5), radioExterior));
  }
  desplazamientos.push(direccion(rumbo + semiapertura, alcance));
  return desplazamientos;
}

const giro = (o: XY, a: XY, b: XY) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Envolvente convexa en sentido antihorario, sin repetir el primer vértice. */
export function envolvente(puntos: XY[]): XY[] {
  const vistos = new Set<string>();
  const orden = puntos
    .filter((p) => {
      const clave = `${p.x},${p.y}`;
      if (vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    })
    .sort((a, b) => a.x - b.x || a.y - b.y);
  if (orden.length < 3) return orden;

  const casco: XY[] = [];
  for (const p of orden) {
    while (casco.length >= 2 && giro(casco[casco.length - 2], casco[casco.length - 1], p) <= 0) casco.pop();
    casco.push(p);
  }
  const inferior = casco.length + 1;
  for (let i = orden.length - 2; i >= 0; i--) {
    const p = orden[i];
    while (casco.length >= inferior && giro(casco[casco.length - 2], casco[casco.length - 1], p) <= 0) casco.pop();
    casco.push(p);
  }
  casco.pop();
  return casco;
}

/**
 * En un lote simple solo barren los bordes con normal exterior a menos de 90° de algún rumbo del
 * arco: los demás no agregan nada fuera del lote. En uno con lados cruzados no hay normal
 * exterior confiable y barren todos, que es lo conservador.
 */
export function piezas(lote: XY[], rumbo: number, alcance: number, semiapertura: number): XY[][] {
  const desplazamientos = desplazamientosDelSector(rumbo, alcance, semiapertura);
  const resultado: XY[][] = [];
  const n = lote.length;
  if (n < 2) return resultado;

  const simple = esAnilloSimple(lote);
  const sentido = areaConSigno(lote) > 0 ? 1 : -1;
  const d = direccion(rumbo, 1);
  const umbral = -Math.sin((semiapertura * Math.PI) / 180) + 1e-9;

  for (let i = 0; i < n; i++) {
    const a = lote[i];
    const b = lote[(i + 1) % n];
    if (simple) {
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const largo = Math.hypot(ex, ey);
      if ((sentido * ey * d.x - sentido * ex * d.y) / largo <= umbral) continue;
    } else if (a.x === b.x && a.y === b.y) {
      continue;
    }

    const puntos: XY[] = [a, b];
    for (const o of desplazamientos) {
      puntos.push({ x: a.x + o.x, y: a.y + o.y }, { x: b.x + o.x, y: b.y + o.y });
    }
    const pieza = envolvente(puntos);
    if (pieza.length >= 3) resultado.push(pieza);
  }
  return resultado;
}
