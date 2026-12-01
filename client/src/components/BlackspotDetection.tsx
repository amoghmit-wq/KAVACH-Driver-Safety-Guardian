/**
 * KAVACH — Blackspot Detection panel.
 * Style: Night Shift cockpit instrument with a live geofence sensor feed.
 */
import { AlertTriangle, Gauge, LocateFixed, MapPin, Radio, ShieldAlert, SlidersHorizontal } from "lucide-react";
import BlackspotMap from "@/components/BlackspotMap";
import { BLACKSPOTS, formatBlackspotDistance, type BlackspotAssessment, type GeoPoint } from "@/lib/blackspots";
import { t, type Language } from "@/lib/i18n";

interface BlackspotDetectionProps {
  assessment: BlackspotAssessment;
  position: GeoPoint;
  tracking: boolean;
  simulation: { active: boolean; spotId: string; distanceM: number };
  speedKmh: number;
  onSelectSimulation: (spotId: string) => void;
  onSetSimulationDistance: (distanceM: number) => void;
  onSetSimulationSpeed: (speedKmh: number) => void;
  onUseLiveGps: () => void;
  language: Language;
}

export default function BlackspotDetection({
  assessment,
  position,
  tracking,
  simulation,
  speedKmh,
  onSelectSimulation,
  onSetSimulationDistance,
  onSetSimulationSpeed,
  onUseLiveGps,
  language,
}: BlackspotDetectionProps) {
  const tr = (key: string, replacements?: Record<string, string | number>) => t(language, key, replacements);
  const alertState = tracking ? assessment.level : "clear";
  const isCritical = alertState === "critical";
  const isWarning = alertState === "warning";
  const stateClass = isCritical
    ? "border-alert-red/70 bg-alert-red/10 text-alert-red"
    : isWarning
      ? "border-kavach/70 bg-kavach/10 text-kavach"
      : "border-nominal/35 bg-nominal/8 text-nominal";
  const stateCopy = isCritical
    ? tr("blackspotCritical")
    : isWarning
      ? tr("blackspotApproach")
      : tracking
        ? tr("blackspotClear")
        : tr("blackspotScanning");

  return (
    <section className={`panel overflow-hidden ${isCritical ? "alert-strobe border-alert-red/70" : ""}`}>
      <div className="flex items-start justify-between gap-3 border-b border-border/70 px-4 py-3">
        <div className="flex items-start gap-2.5">
          <span className={`mt-0.5 flex h-8 w-8 items-center justify-center border ${stateClass}`}>
            {isCritical ? <ShieldAlert className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
          </span>
          <div>
            <p className="instr-label text-foreground/60">BLACKSPOT GEO-FENCE</p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/75">{tr("blackspotSubtitle")}</p>
          </div>
        </div>
        <span className={`instr-value whitespace-nowrap border px-2 py-1 text-[9px] font-bold uppercase ${stateClass}`}>
          {simulation.active ? tr("blackspotPitchMode") : tracking ? tr("blackspotOnline") : tr("blackspotScanning")}
        </span>
      </div>

      <div className="grid gap-3 px-4 py-4 sm:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-3">
          <div className={`border p-3 ${stateClass}`}>
            <span className="instr-label block text-[8px] opacity-70">{tr("blackspotDistance")}</span>
            <span className="mt-1 block font-mono text-3xl font-bold tracking-[-0.07em]">
              {tracking ? formatBlackspotDistance(assessment.distanceM) : "—"}
            </span>
            <span className="mt-1 block font-mono text-[10px] font-bold uppercase tracking-wide">{stateCopy}</span>
          </div>

          <div className="border border-border/80 bg-black/20 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="instr-label text-[8px] text-foreground/50">{tr("blackspotNearest")}</span>
              <span className="instr-value text-[9px] font-bold uppercase text-kavach">{assessment.spot.risk}</span>
            </div>
            <p className="mt-1.5 font-mono text-xs font-bold text-foreground">{assessment.spot.name}</p>
            <p className="mt-1 font-mono text-[10px] leading-relaxed text-foreground/60">{assessment.spot.hazard} · {assessment.spot.crashCount} {tr("blackspotCrashes")}</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="border border-kavach/35 bg-kavach/5 px-2.5 py-2">
              <span className="instr-label block text-[7px] text-foreground/45">{tr("blackspotWarningRadius")}</span>
              <span className="mt-1 font-mono text-sm font-bold text-kavach">{assessment.warningRadiusM} m</span>
            </div>
            <div className="border border-alert-red/35 bg-alert-red/5 px-2.5 py-2">
              <span className="instr-label block text-[7px] text-foreground/45">{tr("blackspotCriticalRadius")}</span>
              <span className="mt-1 font-mono text-sm font-bold text-alert-red">{assessment.criticalRadiusM} m</span>
            </div>
            <div className="border border-nominal/35 bg-nominal/5 px-2.5 py-2">
              <span className="instr-label block text-[7px] text-foreground/45">{tr("blackspotSpeed")}</span>
              <span className="mt-1 font-mono text-sm font-bold text-nominal">{Math.round(speedKmh)} km/h</span>
            </div>
            <div className={`border px-2.5 py-2 ${stateClass}`}>
              <span className="instr-label block text-[7px] opacity-70">{tr("blackspotAlertState")}</span>
              <span className="mt-1 block font-mono text-[10px] font-bold uppercase">{alertState}</span>
            </div>
          </div>
        </div>

        <div className="relative min-h-60 overflow-hidden border border-kavach/25 bg-black/30">
          <div className="pointer-events-none absolute inset-0 z-10 border-[10px] border-[oklch(0.12_0.012_265/0.25)]" />
          <div className="absolute left-2 top-2 z-20 flex items-center gap-1.5 border border-nominal/30 bg-[oklch(0.12_0.012_265/0.88)] px-2 py-1">
            <Radio className="h-3 w-3 text-nominal" />
            <span className="instr-value text-[8px] text-nominal">GPS_MESH</span>
          </div>
          <BlackspotMap position={position} assessment={assessment} tracking={tracking} />
        </div>
      </div>

      <div className="border-t border-border/70 bg-black/15 px-4 py-3">
        <div className="mb-2 flex items-center gap-2">
          <SlidersHorizontal className="h-3.5 w-3.5 text-kavach" />
          <span className="instr-label text-foreground/60">{tr("blackspotSimulation")}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <select
            value={simulation.spotId}
            onChange={(event) => onSelectSimulation(event.target.value)}
            aria-label={tr("blackspotSelect")}
            className="h-9 border border-border bg-background/70 px-2 font-mono text-[11px] text-foreground outline-none focus:border-kavach"
          >
            {BLACKSPOTS.map((spot) => <option value={spot.id} key={spot.id}>{spot.name} · {spot.hazard}</option>)}
          </select>
          <button
            onClick={onUseLiveGps}
            className="flex h-9 items-center justify-center gap-1.5 border border-nominal/45 bg-nominal/8 px-3 font-mono text-[10px] font-bold uppercase tracking-wide text-nominal transition-all duration-150 hover:bg-nominal/15 active:scale-[0.97]"
          >
            <LocateFixed className="h-3.5 w-3.5" /> {tr("blackspotUseLive")}
          </button>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-kavach" />
          <input
            type="range"
            min="0"
            max="1000"
            step="10"
            value={simulation.distanceM}
            onChange={(event) => onSetSimulationDistance(Number(event.target.value))}
            aria-label={tr("blackspotDistanceSlider")}
            className="h-1.5 w-full cursor-pointer accent-kavach"
          />
          <span className="instr-value w-14 text-right text-[10px] font-bold text-kavach">{simulation.distanceM}m</span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Gauge className="h-3.5 w-3.5 shrink-0 text-nominal" />
          <input
            type="range"
            min="0"
            max="120"
            step="1"
            value={speedKmh}
            onChange={(event) => onSetSimulationSpeed(Number(event.target.value))}
            aria-label={tr("blackspotSimSpeed")}
            className="h-1.5 w-full cursor-pointer accent-nominal"
          />
          <span className="instr-value w-14 text-right text-[10px] font-bold text-nominal">{Math.round(speedKmh)}</span>
        </div>
      </div>
    </section>
  );
}
