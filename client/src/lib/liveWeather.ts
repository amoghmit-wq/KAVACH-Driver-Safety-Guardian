/**
 * KAVACH — Live GPS weather profile engine.
 * Converts Open-Meteo weather codes into deterministic edge-safety envelopes.
 * Location is requested only by the browser; no coordinates are sent to Kavach.
 */

export type WeatherCondition = "clear" | "cloudy" | "rain" | "storm" | "fog" | "snow";
export type WeatherRisk = "low" | "medium" | "high" | "extreme";
export type WeatherMode = "auto" | "manual";
export type WeatherSyncStatus = "idle" | "syncing" | "synced" | "blocked" | "unsupported" | "error";

export interface WeatherState {
  condition: WeatherCondition;
  label: string;
  risk: WeatherRisk;
  temp: number;
  visibility: string;
}

export interface WeatherAdaptation {
  multiplier: number;
  fcwCautionTtcSeconds: number;
  blackspotWarningRadiusM: number;
  blackspotCriticalRadiusM: number;
  earThreshold: number;
  profile: "standard" | "wet" | "low-visibility" | "hazardous";
}

export const DEMO_WEATHER_PRESETS: WeatherState[] = [
  { condition: "clear", label: "Clear Skies", risk: "low", temp: 29, visibility: "10 km" },
  { condition: "cloudy", label: "Overcast", risk: "low", temp: 26, visibility: "8 km" },
  { condition: "rain", label: "Heavy Rain", risk: "high", temp: 22, visibility: "3 km" },
  { condition: "storm", label: "Thunderstorm", risk: "extreme", temp: 19, visibility: "1.5 km" },
  { condition: "fog", label: "Dense Fog", risk: "extreme", temp: 15, visibility: "0.4 km" },
  { condition: "snow", label: "Snowstorm / Ice", risk: "extreme", temp: 0, visibility: "0.6 km" },
];

const STATE_BY_CONDITION: Record<WeatherCondition, Omit<WeatherState, "temp">> = {
  clear: { condition: "clear", label: "Clear Skies", risk: "low", visibility: "10 km" },
  cloudy: { condition: "cloudy", label: "Overcast", risk: "low", visibility: "8 km" },
  rain: { condition: "rain", label: "Rain Detected", risk: "high", visibility: "3 km" },
  storm: { condition: "storm", label: "Thunderstorm", risk: "extreme", visibility: "1.5 km" },
  fog: { condition: "fog", label: "Dense Fog", risk: "extreme", visibility: "0.4 km" },
  snow: { condition: "snow", label: "Snowstorm / Ice", risk: "extreme", visibility: "0.6 km" },
};

export function conditionFromOpenMeteoCode(code: number): WeatherCondition {
  if (code === 0 || code === 1) return "clear";
  if (code === 2 || code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return "snow";
  if (code >= 95) return "storm";
  return "cloudy";
}

export function weatherStateFromOpenMeteo(code: number, temperature: number): WeatherState {
  const condition = conditionFromOpenMeteoCode(code);
  return { ...STATE_BY_CONDITION[condition], temp: Math.round(temperature) };
}

export function weatherAdaptationFor(condition: WeatherCondition): WeatherAdaptation {
  switch (condition) {
    case "rain":
      return { multiplier: 1.25, fcwCautionTtcSeconds: 4, blackspotWarningRadiusM: 650, blackspotCriticalRadiusM: 150, earThreshold: 0.2, profile: "wet" };
    case "fog":
      return { multiplier: 1.25, fcwCautionTtcSeconds: 3.5, blackspotWarningRadiusM: 650, blackspotCriticalRadiusM: 150, earThreshold: 0.23, profile: "low-visibility" };
    case "snow":
    case "storm":
      return { multiplier: 1.4, fcwCautionTtcSeconds: 4.2, blackspotWarningRadiusM: 700, blackspotCriticalRadiusM: 210, earThreshold: 0.28, profile: "hazardous" };
    default:
      return { multiplier: 1, fcwCautionTtcSeconds: 3, blackspotWarningRadiusM: 500, blackspotCriticalRadiusM: 150, earThreshold: 0.2, profile: "standard" };
  }
}
