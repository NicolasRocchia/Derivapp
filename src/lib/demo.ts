/**
 * Con "?demo" en la dirección la app es una demostración: arranca en el ejemplo de
 * Zavalla con los datos de ejemplo, sin pedirle nada a Open-Meteo, para mostrarla sin
 * depender de la red. Los datos siguen rotulados como ejemplo, y no se guarda nada:
 * lo que el aplicador tiene en el teléfono no se toca.
 */
export const MODO_DEMO = new URLSearchParams(window.location.search).has("demo");
