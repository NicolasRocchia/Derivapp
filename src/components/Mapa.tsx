import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { iconoComoTexto } from "@/components/tiposDePunto";
import type { PuntoSensible } from "@/motor/lote";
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
  puntos: PuntoSensible[];
  /** Ids de los puntos que la zona alcanza, separados por coma. */
  alcanzados: string;
  /** Ids de los puntos a los que solo llega el alcance máximo, separados por coma. */
  enRango: string;
  /** El próximo toque marca algo: el mapa muestra una cruz. */
  apuntando: boolean;
  /** Cambia cuando hay que volver a encuadrar el lote. */
  encuadre: number;
  /** El mapa sigue montado pero no se ve: lo tapa el corte lateral. */
  oculto: boolean;
  /** Dónde está el aplicador. La marca cambia cada vez que pide ir ahí. */
  ubicacion: { punto: Punto; marca: number } | null;
  alTocar: (punto: Punto) => void;
}

interface Capas {
  zona: L.LayerGroup;
  lote: L.LayerGroup;
  borrador: L.LayerGroup;
  puntos: L.LayerGroup;
  ubicacion: L.LayerGroup;
}

export default function Mapa(props: Props) {
  const { lote, borrador, zona, zonaMaxima, nivel, puntos, alcanzados, enRango, apuntando, encuadre, alTocar } = props;
  const clasesDelEnvoltorio = [
    "absolute inset-0",
    borrador || apuntando ? "mapa-marcando" : "",
    props.oculto ? "invisible" : "",
  ].join(" ");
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
    // crossOrigin: el servidor de Esri lo permite, y así el service worker puede guardar
    // cada imagen con su tamaño real en lugar de reservarle varios megas.
    L.tileLayer(IMAGEN_SATELITAL, { maxZoom: 19, attribution: "Imágenes: Esri", crossOrigin: true }).addTo(m);
    L.tileLayer(NOMBRES, { maxZoom: 19, crossOrigin: true }).addTo(m);

    // Un plano por capa, para que el borde del lote quede arriba de la zona
    // y los puntos sensibles arriba de todo.
    m.createPane("zona").style.zIndex = "410";
    m.createPane("lote").style.zIndex = "420";
    m.createPane("borrador").style.zIndex = "430";
    m.createPane("puntos").style.zIndex = "440";
    capas.current = {
      zona: L.layerGroup().addTo(m),
      lote: L.layerGroup().addTo(m),
      borrador: L.layerGroup().addTo(m),
      puntos: L.layerGroup().addTo(m),
      ubicacion: L.layerGroup().addTo(m),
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

  // Se encuadra el lote junto con la zona de ese momento, para que lo que dice el cartel
  // se vea en el mapa. Pasa cuando cambia el lote, cuando el panel toma su alto
  // definitivo y cuando el aplicador lo pide. No al mover la hora: el mapa saltaría.
  // Por eso la zona se lee acá pero no figura entre las dependencias.
  useEffect(() => {
    const m = mapa.current;
    if (!m || lote.length < 3) return;
    m.invalidateSize();
    const aLaVista = [...lote, ...(zonaMaxima ?? zona ?? [])];
    m.fitBounds(L.latLngBounds(aLaVista.map(aLatLng)).pad(0.35));
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  useEffect(() => {
    const grupo = capas.current?.puntos;
    if (!grupo) return;
    grupo.clearLayers();
    const rojos = alcanzados.split(",");
    const amarillos = enRango.split(",");
    for (const punto of puntos) {
      const estado = rojos.includes(punto.id)
        ? "punto-alcanzado"
        : amarillos.includes(punto.id)
          ? "punto-en-rango"
          : "";
      // El nombre lo escribe el aplicador: va como texto, nunca como HTML.
      const nombre = document.createElement("span");
      nombre.textContent = punto.nombre;
      L.marker(aLatLng(punto), {
        pane: "puntos",
        keyboard: false,
        icon: L.divIcon({
          className: "",
          html: `<div class="punto-sensible ${estado}">${iconoComoTexto(punto.tipo)}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
      })
        .bindTooltip(nombre, { direction: "top", offset: [0, -14] })
        .addTo(grupo);
    }
  }, [puntos, alcanzados, enRango]);

  // Al pedir la ubicación, el mapa va hasta ahí y la marca con un punto azul.
  useEffect(() => {
    const m = mapa.current;
    const grupo = capas.current?.ubicacion;
    if (!m || !grupo || !props.ubicacion) return;
    grupo.clearLayers();
    L.circleMarker(aLatLng(props.ubicacion.punto), {
      pane: "borrador",
      interactive: false,
      radius: 7,
      color: BLANCO,
      weight: 2.5,
      fillColor: "#1d6fd6",
      fillOpacity: 1,
    }).addTo(grupo);
    m.setView(aLatLng(props.ubicacion.punto), Math.max(m.getZoom(), 15));
  }, [props.ubicacion]);

  // Leaflet le agrega sus clases al nodo del mapa. Si React le cambiara el className,
  // se las pisaría y el mapa quedaría en blanco: lo que cambia va en el envoltorio.
  return (
    <div className={clasesDelEnvoltorio}>
      <div ref={contenedor} className="h-full w-full" role="application" aria-label="Mapa del lote" />
    </div>
  );
}
