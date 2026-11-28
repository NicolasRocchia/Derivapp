import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/** Zavalla, Santa Fe: donde arranca el mapa y donde vive el ejemplo. */
export const ZAVALLA: L.LatLngTuple = [-33.0205, -60.883];

// Las mismas imágenes satelitales que usa AgroConnect Mobile en sus mapas.
const IMAGEN_SATELITAL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
// Capa transparente con nombres de localidades, para ubicarse sobre la imagen.
const NOMBRES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";

export default function Mapa() {
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contenedor.current) return;

    const mapa = L.map(contenedor.current, {
      center: ZAVALLA,
      zoom: 14,
      zoomControl: false,
    });
    // Abajo a la derecha: al alcance del pulgar y lejos de la cabecera.
    L.control.zoom({ position: "bottomright" }).addTo(mapa);
    L.tileLayer(IMAGEN_SATELITAL, { maxZoom: 19, attribution: "Imágenes: Esri" }).addTo(mapa);
    L.tileLayer(NOMBRES, { maxZoom: 19 }).addTo(mapa);

    return () => {
      mapa.remove();
    };
  }, []);

  return <div ref={contenedor} className="absolute inset-0" role="application" aria-label="Mapa del lote" />;
}
