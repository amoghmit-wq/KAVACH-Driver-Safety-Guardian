/**
 * KAVACH — automatic mode HUD.
 * Style: Night Shift Automotive HUD Minimalism. Compact diagnostic rail with
 * no implied native sensor access; unavailable browser APIs remain explicit.
 */
import { Activity, BatteryMedium, CircleDot, MonitorUp, Pocket, SunMedium } from "lucide-react";
import type { AutoModeTelemetry, MonitorMode } from "@/hooks/useKavach";
import { t, type Language } from "@/lib/i18n";

interface ModeSwitcherProps {
  mode: MonitorMode;
  telemetry: AutoModeTelemetry;
  language: Language;
  onSetDiagnostic: (scenario: "auto" | "pocket" | "dashboard") => void;
}

function sensorTone(value: string) {
  return value === "near" || value === "dim" || value === "still" || value === "low" ? "text-kavach" : value === "unavailable" || value === "unknown" ? "text-foreground/45" : "text-nominal";
}

export default function ModeSwitcher({ mode, telemetry, language, onSetDiagnostic }: ModeSwitcherProps) {
  const tr = (key: string) => t(language, key);
  const modeActive = mode === "active";
  const reason = telemetry.reason === "dashboard" ? tr("modeReasonDashboard") : telemetry.reason === "pocket" ? tr("modeReasonPocket") : telemetry.reason === "driving" ? tr("modeReasonDriving") : tr("modeReasonStandby");
  return (
    <section className={`mx-4 mt-3 border sm:mx-6 ${modeActive ? "border-nominal/35 bg-nominal/7" : "border-kavach/35 bg-kavach/7"}`} aria-label={tr("autoModeSwitch")}> 
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className={`flex h-8 w-8 items-center justify-center border ${modeActive ? "border-nominal/45 text-nominal" : "border-kavach/45 text-kavach"}`}>{modeActive ? <Activity className="h-4 w-4" /> : <Pocket className="h-4 w-4" />}</div>
          <div><p className="instr-label">{tr("autoModeSwitch")}</p><p className={`instr-value text-[11px] font-bold uppercase tracking-wider ${modeActive ? "text-nominal" : "text-kavach"}`}>{modeActive ? tr("activeMode") : tr("passiveMode")} · {reason}</p></div>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-wide text-foreground/60">
          <span className={sensorTone(telemetry.proximity)}><CircleDot className="mr-1 inline h-3 w-3" />{tr("modeProximity")}: {tr(`modeSensor${telemetry.proximity[0].toUpperCase()}${telemetry.proximity.slice(1)}`)}</span>
          <span className={sensorTone(telemetry.light)}><SunMedium className="mr-1 inline h-3 w-3" />{tr("modeLight")}: {tr(`modeSensor${telemetry.light[0].toUpperCase()}${telemetry.light.slice(1)}`)}</span>
          <span className={sensorTone(telemetry.motion)}><Activity className="mr-1 inline h-3 w-3" />{tr("modeMotion")}: {tr(`modeSensor${telemetry.motion[0].toUpperCase()}${telemetry.motion.slice(1)}`)}</span>
          <span className={sensorTone(telemetry.battery)}><BatteryMedium className="mr-1 inline h-3 w-3" />{tr("modeBattery")}: {telemetry.batteryPercent === null ? tr("modeSensorUnavailable") : `${telemetry.batteryPercent}%`}</span>
        </div>
        <div className="flex items-center gap-1.5"><span className="hidden instr-label text-[8px] sm:inline">{tr("modeDiagnostics")}</span><button onClick={() => onSetDiagnostic("pocket")} className="inline-flex h-7 items-center gap-1 border border-kavach/35 bg-background/35 px-2 text-[9px] font-mono uppercase text-kavach transition active:scale-95"><Pocket className="h-3 w-3" />{tr("modePocketTest")}</button><button onClick={() => onSetDiagnostic("dashboard")} className="inline-flex h-7 items-center gap-1 border border-nominal/35 bg-background/35 px-2 text-[9px] font-mono uppercase text-nominal transition active:scale-95"><MonitorUp className="h-3 w-3" />{tr("modeMountTest")}</button><button onClick={() => onSetDiagnostic("auto")} className="h-7 border border-border bg-background/35 px-2 text-[9px] font-mono uppercase text-foreground/65 transition active:scale-95">{tr("modeAuto")}</button></div>
      </div>
    </section>
  );
}
