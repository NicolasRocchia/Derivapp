# Derivapp

Cuándo aplicar y hacia dónde va la deriva: una pantalla para aplicadores de fitosanitarios, pensada para el teléfono.

**Está publicada en [derivapp.pages.dev](https://derivapp.pages.dev).** Desde Chrome en Android se puede instalar con "Agregar a la pantalla principal".

Es un prototipo construido en la Aleph Hackathon Rosario, el 28 de noviembre de 2026. Está pensado como una funcionalidad para integrar a AgroConnect, y acá vive como app independiente.

## Qué hace

- **Marcás tu lote** tocando las esquinas sobre la imagen satelital.
- **Trae el pronóstico** de las próximas 72 horas y pinta cada hora de verde, amarillo o rojo, según viento, ráfagas, Delta T, inversión térmica y lluvia. Una hora a la que le falta el viento, la temperatura o la humedad queda en gris y no entra en ninguna ventana.
- **Dibuja hacia dónde va la deriva** a cada hora y hasta dónde llegaría, sobre el mapa.
- **Mira lo que rodea al lote:** si la zona alcanza una escuela, una casa o un curso de agua que marcaste, esa hora pasa a rojo aunque el clima sea ideal.
- **Propone la mejor ventana** para aplicar.
- **Te deja probar otra forma de aplicar:** equipo (autopropulsado, dron, avión o mochila), altura y tamaño de gota cambian la zona al instante.
- **Muestra el corte lateral:** qué gotas caen y cuáles se van con el viento, cuántos litros de cada 100 no llegan al cultivo y qué cambia con una gota más gruesa o bajando la altura.

Además trae las herramientas de campo de la app Android, en el menú ☰ de la barra:

- **Caldo:** cuánto poner de cada producto en cada tanque, y cuánta agua.
- **Calibración:** el caudal que necesitás por pico o del dron, y cuánto te desviás con el que mediste.
- **Conversor de dosis:** de concentración cada 100 litros a dosis por hectárea, y al revés.
- **Autonomía del dron:** cuántos vuelos y cuánto tiempo pide un lote, y cuánto cargar en cada vuelo.
- **Costos y rentabilidad:** cuánto deja un trabajo según las hectáreas y el recorrido.

Funcionan sin conexión, y los datos de la máquina o del dron quedan guardados en el teléfono.

El modelo de deriva es orientativo. Sirve para comparar horas y formas de aplicar, no para predecir metros exactos, y no reemplaza la receta, la etiqueta ni las distancias que fija cada ordenanza.

## Stack

React, TypeScript, Vite, Tailwind, Leaflet y Vitest. Sin backend: el pronóstico se pide a Open-Meteo desde el navegador y lo que marca el aplicador queda guardado en su teléfono.

## Cómo correrlo

Requiere Node 22 o superior.

```bash
npm install
npm run dev     # http://localhost:5175
npm test
npm run build
```

Las fórmulas de las herramientas viven en `src/herramientas`, con los mismos casos de prueba que la app Android.

El cálculo de la deriva vive en `src/motor`, separado de la pantalla. Es el motor de deriva de AgroConnect, el mismo de la app Android: el alcance fraccion-r2 y la zona edge-v2, que barre cada borde del lote que mira a sotavento. Los tests reproducen sus vectores de control (`src/motor/datosDePrueba/alcance_r2.json`, copiado de la app Android) y comparan la zona contra una referencia de fuerza bruta. Si cambia una constante del motor, hay que cambiarla en los dos lados.

## Demostración sin depender de la red

Con `?demo` al final de la dirección, [derivapp.pages.dev/?demo](https://derivapp.pages.dev/?demo), la app arranca directo en el ejemplo de Zavalla con los datos de ejemplo guardados y con gota fina, y no le pide nada a Open-Meteo. Las horas quedan rotuladas como ejemplo, y lo que el aplicador tenga guardado en el teléfono no se toca.

## Datos de terceros

- Pronóstico: [Open-Meteo](https://open-meteo.com/).
- Datos de ejemplo: cuatro días reales de noviembre de 2026 en Zavalla según Open-Meteo (el 23, el 25, el 15 y el 8), guardados en `src/datos/tiempoDeEjemplo.ts`. No son días seguidos: se eligieron para que el ejemplo muestre horas favorables, marginales y no recomendadas. Se usan solo en el lote de ejemplo, cuando el pronóstico no se puede traer o en la demostración, y la pantalla lo avisa en cada hora.
- Imágenes satelitales: Esri World Imagery, las mismas que usa AgroConnect.
- Escuelas, centro de salud y arroyo del ejemplo de Zavalla: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright).

## De dónde viene

- La idea y los umbrales agronómicos vienen de AgroConnect, la plataforma de recetas y fiscalización de aplicaciones para la que está pensada.
- El diseño del motor de deriva se escribió el día anterior a la hackatón.
- El prototipo se escribió durante la hackatón. Después se sumaron el motor de deriva de AgroConnect y las herramientas de campo, traídos de la app Android.
