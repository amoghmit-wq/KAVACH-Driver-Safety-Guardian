/**
 * KAVACH — Client-side Blackspot proximity engine.
 * Uses the Haversine formula so GPS and pitch-mode positions are evaluated
 * locally; no driver location is sent to a backend.
 */

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Blackspot {
  id: string;
  name: string;
  lat: number;
  lng: number;
  risk: "high" | "critical";
  hazard: string;
  crashCount: number;
}

export type BlackspotAlertLevel = "clear" | "warning" | "critical";

export interface BlackspotAssessment {
  spot: Blackspot;
  distanceM: number;
  level: BlackspotAlertLevel;
  warningRadiusM: number;
  criticalRadiusM: number;
}

const EARTH_RADIUS_M = 6_371_000;

/* Pitch-ready sample locations around Bengaluru. These are illustrative
   prototype records, not an authoritative road-safety dataset. */
export const BLACKSPOTS: Blackspot[] = [
  { id: "kr-circle", name: "K.R. Circle", lat: 12.975, lng: 77.592, risk: "critical", hazard: "Multi-arm junction", crashCount: 28 },
  { id: "mekhri", name: "Mekhri Circle", lat: 13.0204, lng: 77.5731, risk: "high", hazard: "Blind curve", crashCount: 17 },
  { id: "silk-board", name: "Silk Board Junction", lat: 12.9174, lng: 77.6226, risk: "critical", hazard: "Frequent pedestrian crossing", crashCount: 34 },
  { id: "tin-factory", name: "Tin Factory Junction", lat: 12.9984, lng: 77.663, risk: "critical", hazard: "High-speed merge", crashCount: 31 },
  { id: "hebbal", name: "Hebbal Flyover", lat: 13.0359, lng: 77.597, risk: "high", hazard: "Lane divergence", crashCount: 19 },
  { id: "marathahalli", name: "Marathahalli Bridge", lat: 12.9569, lng: 77.7011, risk: "high", hazard: "Sharp junction", crashCount: 16 },
  { id: "koramangala", name: "Koramangala Inner Ring", lat: 12.9352, lng: 77.6245, risk: "high", hazard: "Pedestrian crossing", crashCount: 14 },
  { id: "electronic-city", name: "Electronic City Phase I", lat: 12.8399, lng: 77.677, risk: "critical", hazard: "Service-road crossover", crashCount: 26 },
];

export function haversineMeters(a: GeoPoint, b: GeoPoint) {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function assessBlackspots(position: GeoPoint, warningRadiusM = 500, criticalRadiusM = 150): BlackspotAssessment {
  const spot = BLACKSPOTS.reduce((nearest, candidate) =>
    haversineMeters(position, candidate) < haversineMeters(position, nearest) ? candidate : nearest
  );
  const distanceM = Math.round(haversineMeters(position, spot));
  return {
    spot,
    distanceM,
    warningRadiusM,
    criticalRadiusM,
    level: distanceM <= criticalRadiusM ? "critical" : distanceM <= warningRadiusM ? "warning" : "clear",
  };
}

/** Creates a point due north of a selected spot for pitch-mode distance testing. */
export function positionForSimulatedDistance(spot: Blackspot, distanceM: number): GeoPoint {
  return { lat: spot.lat + (distanceM / EARTH_RADIUS_M) * (180 / Math.PI), lng: spot.lng };
}

export function formatBlackspotDistance(distanceM: number) {
  return distanceM >= 1000 ? `${(distanceM / 1000).toFixed(1)} km` : `${Math.round(distanceM)} m`;
}
