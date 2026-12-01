/**
 * KAVACH — Dispatcher fleet map (post-accident).
 * Uses the built-in MapView (Google Maps via Manus proxy, no API key needed).
 * Style: Night Shift — dark-themed panel, amber emergency pin, fleet units.
 */
import { useEffect, useRef } from "react";
import { MapView } from "@/components/Map";
import type { GeoState } from "@/hooks/useKavach";

interface FleetMapProps {
  geo: GeoState;
  active: boolean;
}

/* Simulated nearby emergency units */
const FLEET_OFFSETS = [
  { dx: 0.018, dy: 0.014, unit: "AMB-07" },
  { dx: -0.022, dy: 0.009, unit: "POL-12" },
  { dx: 0.009, dy: -0.02, unit: "AMB-03" },
];

export default function FleetMap({ geo, active }: FleetMapProps) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);

  const onMapReady = (map: google.maps.Map) => {
    mapRef.current = map;
    map.setOptions({
      center: { lat: geo.lat, lng: geo.lng },
      zoom: 14,
      disableDefaultUI: true,
      clickableIcons: false,
      mapId: undefined,
    } as unknown as google.maps.MapOptions);
    applyMarkers(map, geo);
  };

  function applyMarkers(map: google.maps.Map, g: GeoState) {
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    // Emergency pin at driver location
    const pin = new google.maps.Marker({
      position: { lat: g.lat, lng: g.lng },
      map,
      title: "Crash location",
      icon: {
        path: "M12 0 C6.5 0 2 4.5 2 10 C2 18 12 30 12 30 C12 30 22 18 22 10 C22 4.5 17.5 0 12 0 Z M12 15 A5 5 0 1 1 12 5 A5 5 0 0 1 12 15 Z",
        scale: 1.15,
        fillColor: "#F5A623",
        fillOpacity: 1,
        strokeColor: "#7a4f05",
        strokeWeight: 1,
        anchor: new google.maps.Point(12, 30),
      },
      zIndex: 10,
    });
    markersRef.current.push(pin);
    new google.maps.InfoWindow({ content: `<div style="font-family:monospace;font-size:12px;color:#111">CRASH SITE<br/>${g.lat.toFixed(4)}, ${g.lng.toFixed(4)}</div>` }).open(map, pin);

    // Fleet units
    FLEET_OFFSETS.forEach((f, i) => {
      const colors = ["#3DD6C4", "#5B8DEF", "#E8A0C0"];
      const m = new google.maps.Marker({
        position: { lat: g.lat + f.dx, lng: g.lng + f.dy },
        map,
        title: f.unit,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: colors[i],
          fillOpacity: 0.95,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
      });
      new google.maps.InfoWindow({ content: `<div style="font-family:monospace;font-size:12px;color:#111">${f.unit} — En route</div>` }).addListener?.("closeclick", () => {});
      markersRef.current.push(m);
    });
  }

  useEffect(() => {
    if (mapRef.current && active) applyMarkers(mapRef.current, geo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, active]);

  return (
    <div className="panel relative overflow-hidden">
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <span className="instr-label">Dispatcher Fleet View</span>
        <span className="instr-value text-[11px] text-nominal">
          {active ? "3 UNITS EN ROUTE" : "STANDBY"}
        </span>
      </div>
      <div className="mx-3 mb-3 h-64 overflow-hidden rounded-lg border border-border">
        <MapView className="h-full w-full" onMapReady={onMapReady} />
      </div>
    </div>
  );
}
