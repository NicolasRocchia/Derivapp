# Derivapp

Cuándo aplicar y hacia dónde va la deriva: una pantalla para aplicadores de fitosanitarios, pensada para el teléfono.

Es un prototipo construido en la Aleph Hackathon Rosario, el 28 de noviembre de 2026. Está pensado como una funcionalidad para integrar a AgroConnect, y acá vive como app independiente.

## Stack

React, TypeScript, Vite, Tailwind y Vitest. Sin backend.

## Cómo correrlo

Requiere Node 22 o superior.

```bash
npm install
npm run dev     # http://localhost:5175
npm test
npm run build
```

## De dónde viene

- La idea y los umbrales agronómicos vienen de AgroConnect, la plataforma de recetas y fiscalización de aplicaciones para la que está pensada.
- El diseño del motor de deriva se escribió el día anterior a la hackatón.
- Todo el código de este repositorio se escribió durante la hackatón.
