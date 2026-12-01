/**
 * KAVACH — Blackspot geofence map.
 * Style: Night Shift HUD map layer with amber warning and red critical rings.
 */
import { useEffect, useRef } from "react";
import { MapView } from "@/components/Map";
import { BLACKSPOTS, type BlackspotAssessment, type GeoPoint } from "@/lib/blackspots";

interface BlackspotMapProps {
  position: GeoPoint;
  assessment: BlackspotAssessment;
  tracking: boolean;
}

export default function BlackspotMap({ position, assessment, tracking }: BlackspotMapProps) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const overlaysRef = useRef<Array<google.maps.Marker | google.maps.Circle>>([]);

  const paintMap = (map: google.maps.Map) => {
    overlaysRef.current.forEach((overlay) => overlay.setMap(null));
    overlaysRef.current = [];

    BLACKSPOTS.forEach((spot) => {
      const marker = new google.maps.Marker({
        map,
        position: spot,
        title: `${spot.name} — ${spot.hazard}`,
        icon: {
          path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: 5,
          rotation: 180,
          fillColor: spot.risk === "critical" ? "#e05050" : "#f5a623",
          fillOpacity: 1,
          strokeColor: "#101217",
          strokeWeight: 1.5,
        },
      });
      new google.maps.InfoWindow({
        content: `<div style="font-family:monospace;font-size:11px;color:#161616"><b>${spot.name}</b><br/>${spot.hazard}<br/>${spot.crashCount} recorded crashes</div>`,
      }).addListener("closeclick", () => undefined);
      overlaysRef.current.push(marker);

      const warningRing = new google.maps.Circle({
        map,
        center: spot,
        radius: assessment.warningRadiusM,
        fillColor: "#f5a623",
        fillOpacity: 0.035,
        strokeColor: "#f5a623",
        strokeOpacity: 0.42,
        strokeWeight: 1,
      });
      overlaysRef.current.push(warningRing);
    });

    const criticalRing = new google.maps.Circle({
      map,
      center: assessment.spot,
      radius: assessment.criticalRadiusM,
      fillColor: "#e05050",
      fillOpacity: 0.09,
      strokeColor: "#e05050",
      strokeOpacity: 0.85,
      strokeWeight: 2,
    });
    overlaysRef.current.push(criticalRing);

    const driver = new google.maps.Marker({
      map,
      position,
      zIndex: 20,
      title: tracking ? "Driver position" : "GPS awaiting lock",
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 8,
        fillColor: tracking ? "#3dd6c4" : "#7e8796",
        fillOpacity: 1,
        strokeColor: "#f7f7f2",
        strokeWeight: 2,
      },
    });
    overlaysRef.current.push(driver);
    map.panTo(position);
  };

  const onMapReady = (map: google.maps.Map) => {
    mapRef.current = map;
    map.setOptions({
      center: position,
      zoom: 13,
      disableDefaultUI: true,
      clickableIcons: false,
      mapId: undefined,
    } as unknown as google.maps.MapOptions);
    paintMap(map);
  };

  useEffect(() => {
    if (mapRef.current) paintMap(mapRef.current);
    // Map overlays are intentionally redrawn from compact GPS state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position.lat, position.lng, assessment.spot.id, assessment.level, assessment.warningRadiusM, assessment.criticalRadiusM, tracking]);

  useEffect(() => () => overlaysRef.current.forEach((overlay) => overlay.setMap(null)), []);

  return <MapView className="h-full w-full" initialCenter={position} initialZoom={13} onMapReady={onMapReady} />;
}
