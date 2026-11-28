/**
 * Temperatura de bulbo húmedo en °C, con la fórmula de Stull (2011).
 * T en °C y HR en %. Las arcotangentes van en radianes.
 */
export function bulboHumedo(temperatura: number, humedad: number): number {
  return (
    temperatura * Math.atan(0.151977 * Math.sqrt(humedad + 8.313659)) +
    Math.atan(temperatura + humedad) -
    Math.atan(humedad - 1.676331) +
    0.00391838 * Math.pow(humedad, 1.5) * Math.atan(0.023101 * humedad) -
    4.686035
  );
}

/**
 * Delta T en °C: la temperatura menos la de bulbo húmedo. Resume en un número
 * cuánto evapora el aire. Con humedad cercana al 100 % la fórmula puede dar
 * apenas negativo, y se toma como cero.
 */
export function deltaT(temperatura: number, humedad: number): number {
  return Math.max(0, temperatura - bulboHumedo(temperatura, humedad));
}
