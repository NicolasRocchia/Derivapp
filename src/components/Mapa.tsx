import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Nivel, Punto } from "@/motor/tipos";

/** Zavalla, Santa Fe: donde arranca el mapa y donde vive el ejemplo. */
export const ZAVALLA: L.LatLngTuple = [-33.0205, -60.883];

// Las mismas imágenes satelitales que usa AgroConnect Mobile en sus mapas.
const IMAGEN_SATELITAL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
// Capa transparente con nombres de localidades, para ubicarse sobre la imagen.
const NOMBRES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";

// Leaflet pinta con atributos de SVG, que no resuelven variables de CSS: van literales.
const COLOR_DE_NIVEL: Record<Nivel, string> = { ok: "#16a34a", precaucion: "#d97706", no: "#dc2626" };
const BLANCO = "#ffffff";
const VERDE_OSCURO = "#1f3320";

const aLatLng = (p: Punto): L.LatLngTuple => [p.lat, p.lon];

interface Props {
  /** El lote confirmado. Vacío si todavía no hay. */
  lote: Punto[];
  /** Los vértices mientras se está marcando. Null si no se está marcando. */
  borrador: Punto[] | null;
  /** La zona de deriva de la hora elegida. */
  zona: Punto[] | null;
  /** La zona del alcance máximo, cuando el equipo da un rango. */
  zonaMaxima: Punto[] | null;
  nivel: Nivel;
  /** Cambia cuando hay que volver a encuadrar el lote. */
  encuadre: number;
  alTocar: (punto: Punto) => void;
}

interface Capas {
  zona: L.LayerGroup;
  lote: L.LayerGroup;
  borrador: L.LayerGroup;
}

export default function Mapa({ lote, borrador, zona, zonaMaxima, nivel, encuadre, alTocar }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const capas = useRef<Capas | null>(null);
  const tocar = useRef(alTocar);

  useEffect(() => {
    tocar.current = alTocar;
  }, [alTocar]);

  useEffect(() => {
    const nodo = contenedor.current;
    if (!nodo) return;

    const m = L.map(nodo, { center: ZAVALLA, zoom: 14, zoomControl: false });
    // Abajo a la derecha: al alcance del pulgar y lejos de la cabecera.
    L.control.zoom({ position: "bottomright" }).addTo(m);
    L.tileLayer(IMAGEN_SATELITAL, { maxZoom: 19, attribution: "Imágenes: Esri" }).addTo(m);
    L.tileLayer(NOMBRES, { maxZoom: 19 }).addTo(m);

    // Un plano por capa, para que el borde del lote quede siempre arriba de la zona.
    m.createPane("zona").style.zIndex = "410";
    m.createPane("lote").style.zIndex = "420";
    m.createPane("borrador").style.zIndex = "430";
    capas.current = {
      zona: L.layerGroup().addTo(m),
      lote: L.layerGroup().addTo(m),
      borrador: L.layerGroup().addTo(m),
    };

    m.on("click", (evento) => tocar.current({ lat: evento.latlng.lat, lon: evento.latlng.lng }));

    // El panel cambia de alto según el estado: el mapa tiene que enterarse.
    const observador = new ResizeObserver(() => m.invalidateSize());
    observador.observe(nodo);

    mapa.current = m;
    return () => {
      observador.disconnect();
      m.remove();
      mapa.current = null;
      capas.current = null;
    };
  }, []);

  useEffect(() => {
    const grupo = capas.current?.zona;
    if (!grupo) return;
    grupo.clearLayers();
    const color = COLOR_DE_NIVEL[nivel];
    if (zonaMaxima && zonaMaxima.length >= 3) {
      L.polygon(zonaMaxima.map(aLatLng), {
        pane: "zona",
        interactive: false,
        color,
        weight: 1.5,
        dashArray: "6 6",
        fillColor: color,
        fillOpacity: 0.15,
      }).addTo(grupo);
    }
    if (zona && zona.length >= 3) {
      L.polygon(zona.map(aLatLng), {
        pane: "zona",
        interactive: false,
        color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.4,
      }).addTo(grupo);
    }
  }, [zona, zonaMaxima, nivel]);

  useEffect(() => {
    const grupo = capas.current?.lote;
    if (!grupo) return;
    grupo.clearLayers();
    if (lote.length < 3) return;
    L.polygon(lote.map(aLatLng), {
      pane: "lote",
      interactive: false,
      color: BLANCO,
      weight: 2.5,
      fillColor: BLANCO,
      fillOpacity: 0.1,
    }).addTo(grupo);
  }, [lote]);

  // Se encuadra cuando cambia el lote y cuando el panel toma su alto definitivo,
  // con aire alrededor para ver la zona. No se repite al mover la hora.
  useEffect(() => {
    const m = mapa.current;
    if (!m || lote.length < 3) return;
    m.invalidateSize();
    m.fitBounds(L.latLngBounds(lote.map(aLatLng)).pad(0.5));
  }, [lote, encuadre]);

  useEffect(() => {
    const grupo = capas.current?.borrador;
    if (!grupo) return;
    grupo.clearLayers();
    if (!borrador) return;
    if (borrador.length >= 2) {
      const contorno = borrador.length >= 3 ? [...borrador, borrador[0]] : borrador;
      L.polyline(contorno.map(aLatLng), {
        pane: "borrador",
        interactive: false,
        color: BLANCO,
        weight: 2.5,
        dashArray: "4 6",
      }).addTo(grupo);
    }
    for (const vertice of borrador) {
      L.circleMarker(aLatLng(vertice), {
        pane: "borrador",
        interactive: false,
        radius: 6,
        color: VERDE_OSCURO,
        weight: 2,
        fillColor: BLANCO,
        fillOpacity: 1,
      }).addTo(grupo);
    }
  }, [borrador]);

  // Leaflet le agrega sus clases al nodo del mapa. Si React le cambiara el className,
  // se las pisaría y el mapa quedaría en blanco: lo que cambia va en el envoltorio.
  return (
    <div className={`absolute inset-0 ${borrador ? "mapa-marcando" : ""}`}>
      <div ref={contenedor} className="h-full w-full" role="application" aria-label="Mapa del lote" />
    </div>
  );
}
