import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

// El service worker se registra en src/lib/versionNueva.ts, que es quien avisa
// cuando hay una versión nueva.

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
