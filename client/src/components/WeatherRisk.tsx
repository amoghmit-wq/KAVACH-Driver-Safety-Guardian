/**
 * KAVACH — Live weather risk adaptation instrument.
 * Style: Night Shift automotive HUD; telemetry leads, controls are secondary.
 */
import type { ReactNode } from "react";
import { Cloud, CloudFog, CloudRain, CloudSnow, Gauge, MapPin, Radio, RefreshCw, Sun } from "lucide-react";
import type { WeatherAdaptation, WeatherCondition, WeatherMode, WeatherState, WeatherSyncStatus } from "@/hooks/useKavach";
import { safeSpeedFor } from "@/hooks/useKavach";
import { riskLabel, t, weatherLabel, type Language } from "@/lib/i18n";

const ICONS: Record<WeatherCondition, ReactNode> = {
  clear: <Sun className="h-5 w-5 text-kavach" />,
  cloudy: <Cloud className="h-5 w-5 text-foreground/70" />,
  rain: <CloudRain className="h-5 w-5 text-chart-4" />,
  storm: <CloudSnow className="h-5 w-5 text-alert-red" />,
  fog: <CloudFog className="h-5 w-5 text-foreground/50" />,
  snow: <CloudSnow className="h-5 w-5 text-sky-200" />,
};

const RISK_COLORS: Record<WeatherState["risk"], string> = {
  low: "text-nominal",
  medium: "text-kavach",
  high: "text-chart-4",
  extreme: "text-alert-red",
};

interface WeatherRiskProps {
  weather: WeatherState;
  mode: WeatherMode;
  adaptation: WeatherAdaptation;
  syncStatus: WeatherSyncStatus;
  location: string;
  lastSyncedAt: number | null;
  syncError: string;
  overrideAt: number | null;
  onUseAuto: () => void;
  onUseManual: () => void;
  onSelectManualWeather: (condition: WeatherCondition) => void;
  onRefreshLive: () => void;
  onCycle: () => void;
  language: Language;
}

export default function WeatherRisk({
  weather,
  mode,
  adaptation,
  syncStatus,
  location,
  lastSyncedAt,
  syncError,
  overrideAt,
  onUseAuto,
  onUseManual,
  onSelectManualWeather,
  onRefreshLive,
  onCycle,
  language,
}: WeatherRiskProps) {
  const riskText = riskLabel(language, weather.risk);
  const riskColor = RISK_COLORS[weather.risk];
  const safe = safeSpeedFor(weather, language);
  const needsAccommodation = adaptation.multiplier > 1;
  const syncAge = lastSyncedAt ? `${Math.max(0, Math.floor((Date.now() - lastSyncedAt) / 60_000))}m ago` : "—";
  const syncCopy = syncStatus === "synced"
    ? t(language, "weatherGpsSynced", { age: syncAge })
    : syncStatus === "syncing"
      ? t(language, "weatherGpsSyncing")
      : syncStatus === "blocked" || syncStatus === "unsupported" || syncStatus === "error"
        ? `${t(language, "weatherGpsBlocked")}${syncError ? ` · ${syncError}` : ""}`
        : t(language, "weatherGpsWaiting");

  return (
    <div className="panel px-4 py-3">
      <div className="flex items-center justify-between pb-2">
        <span className="instr-label flex items-center gap-1.5"><Gauge className="h-3 w-3" />{t(language, "roadRisk")}</span>
        <span className={`instr-value text-[11px] ${riskColor}`}>{riskText}</span>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-1 border border-border/70 bg-black/20 p-1">
        <button type="button" onClick={onUseAuto} className={`px-2 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] transition-colors ${mode === "auto" ? "bg-nominal/15 text-nominal" : "text-foreground/45 hover:text-foreground"}`}>{t(language, "weatherAutoMode")}</button>
        <button type="button" onClick={onUseManual} className={`px-2 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] transition-colors ${mode === "manual" ? "bg-kavach/15 text-kavach" : "text-foreground/45 hover:text-foreground"}`}>{t(language, "weatherManualMode")}</button>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background/60">{ICONS[weather.condition]}</div>
        <div className="flex flex-col">
          <span className="instr-value text-sm text-foreground">{weatherLabel(language, weather.condition)}</span>
          <span className="instr-value text-[11px] text-muted-foreground">{weather.temp}°C · {t(language, "visibility")} {weather.visibility}</span>
        </div>
        <span className={`instr-value ml-auto rounded-md border px-2 py-1 text-[10px] ${needsAccommodation ? "border-alert-red/50 bg-alert-red/10 text-alert-red" : "border-nominal/40 bg-nominal/10 text-nominal"}`}>{needsAccommodation ? t(language, "highRisk") : t(language, "nominalMode")}</span>
      </div>

      <div className="mt-3 border border-border/70 bg-black/20 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2"><span className="instr-label flex items-center gap-1.5 text-[8px]"><Radio className={`h-3 w-3 ${syncStatus === "synced" ? "text-nominal" : "text-kavach"}`} />{t(language, "weatherLiveStatus")}</span><span className="instr-value text-[9px] text-kavach">×{adaptation.multiplier.toFixed(2)}</span></div>
        <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[9px] text-foreground/65"><MapPin className="h-3 w-3 text-foreground/40" />{location || t(language, "weatherGpsWaiting")}</p>
        <div className="mt-1.5 flex items-center justify-between gap-3"><p className="font-mono text-[9px] text-foreground/55">{syncCopy}</p><button type="button" onClick={onRefreshLive} disabled={mode !== "auto" || syncStatus === "syncing"} className="shrink-0 text-kavach disabled:opacity-40" aria-label={t(language, "weatherRefresh")}><RefreshCw className={`h-3.5 w-3.5 ${syncStatus === "syncing" ? "animate-spin" : ""}`} /></button></div>
      </div>

      <div className={`mt-3 rounded-md border px-3 py-2.5 ${needsAccommodation ? "border-kavach/60 bg-kavach/10" : "border-border bg-background/40"}`}>
        <div className="flex items-center gap-3">
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center"><svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90"><circle cx="18" cy="18" r="15.2" fill="none" stroke="oklch(0.78 0.16 70 / 0.2)" strokeWidth="3" /><circle cx="18" cy="18" r="15.2" fill="none" stroke="oklch(0.78 0.16 70)" strokeWidth="3" strokeDasharray="95.5" strokeDashoffset={95.5 - (Math.min(safe.speed, 100) / 100) * 95.5} strokeLinecap="round" /></svg><span className="instr-value absolute text-sm text-foreground">{safe.speed}</span></div>
          <div className="flex min-w-0 flex-col"><span className="instr-value text-[10px] uppercase tracking-wider text-muted-foreground">{needsAccommodation ? t(language, "recommendedSpeed") : t(language, "currentEnvelope")}</span><span className={`instr-value text-[13px] ${needsAccommodation ? "text-kavach" : "text-foreground/80"}`}>{safe.speed} km/h MAX</span><span className="instr-value truncate text-[10px] text-foreground/55">{needsAccommodation ? safe.advisory : t(language, "standardLimits")}</span></div>
        </div>
      </div>

      {mode === "manual" && <div className="mt-3 border border-kavach/30 bg-kavach/5 p-2.5"><span className="instr-label block text-[8px] text-kavach">{t(language, "weatherManualControls")}</span><div className="mt-2 grid grid-cols-2 gap-1.5"><button type="button" onClick={() => onSelectManualWeather("clear")} className="border border-border bg-background/50 px-2 py-1.5 font-mono text-[9px] uppercase text-foreground/75 hover:border-kavach">{weatherLabel(language, "clear")}</button><button type="button" onClick={() => onSelectManualWeather("rain")} className="border border-border bg-background/50 px-2 py-1.5 font-mono text-[9px] uppercase text-foreground/75 hover:border-kavach">{weatherLabel(language, "rain")}</button><button type="button" onClick={() => onSelectManualWeather("fog")} className="border border-border bg-background/50 px-2 py-1.5 font-mono text-[9px] uppercase text-foreground/75 hover:border-kavach">{weatherLabel(language, "fog")}</button><button type="button" onClick={() => onSelectManualWeather("snow")} className="border border-border bg-background/50 px-2 py-1.5 font-mono text-[9px] uppercase text-foreground/75 hover:border-kavach">{weatherLabel(language, "snow")}</button></div>{overrideAt && <p className="mt-2 font-mono text-[9px] text-kavach">{t(language, "weatherOverrideApplied", { profile: adaptation.profile.toUpperCase() })}</p>}</div>}

      <button type="button" onClick={onCycle} className="mt-3 w-full rounded-md border border-border bg-background/50 py-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground transition-all duration-150 ease-out hover:border-kavach/50 hover:text-foreground active:scale-[0.97]">{t(language, "cycleWeather")}</button>
    </div>
  );
}
