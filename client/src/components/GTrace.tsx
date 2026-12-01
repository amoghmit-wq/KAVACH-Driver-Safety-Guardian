/**
 * KAVACH — Live accelerometer G-force trace + crash detection card.
 * Style: Night Shift — instrument panel, mono numerals, amber/teal/red semantics.
 * The shared hook owns DeviceMotion permission and crash sensing; this panel is
 * a readout plus a compact desktop-only impact simulator.
 */
import { Activity, Smartphone, MousePointer2, ShieldAlert } from "lucide-react";
import { t, type Language } from "@/lib/i18n";
import type { MotionPermissionState } from "@/hooks/useKavach";

interface GTraceProps {
  gForce: number;
  history: number[];
  ping: boolean;
  peakG: number;
  motionPermission: MotionPermissionState;
  language: Language;
  canSimulate: boolean;
  onRequestPermission: () => void;
  onSimulateImpact: () => void;
}

export default function GTrace({ gForce, history, ping, peakG, motionPermission, language, canSimulate, onRequestPermission, onSimulateImpact }: GTraceProps) {
  const tr = (key: string) => t(language, key);

  const width = 260;
  const height = 56;
  const maxG = 6;
  const points = history
    .map((v, i) => {
      const x = (i / (history.length - 1)) * width;
      const y = height - (v / maxG) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const inAlert = gForce > 4;

  return (
    <div className="panel px-4 py-3">
      <div className="flex items-center justify-between gap-3 pb-2">
        <span className="instr-label flex items-center gap-1.5">
          <Activity className="h-3 w-3" />
          {tr("motionSensor")}
        </span>
        <span className={`instr-value text-[10px] ${motionPermission === "active" ? "text-nominal" : motionPermission === "blocked" ? "text-alert-red" : "text-kavach"}`}>
          {motionPermission === "active" ? tr("motionActive") : motionPermission === "needs-permission" ? tr("motionPermissionNeeded") : motionPermission === "requesting" ? tr("motionRequesting") : motionPermission === "blocked" ? tr("motionBlocked") : tr("motionDesktopMode")}
        </span>
      </div>

      <div className="flex items-end gap-3">
        <div className="relative">
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block">
            {/* 4G threshold line */}
            <line
              x1={0}
              y1={height - (4 / maxG) * height}
              x2={width}
              y2={height - (4 / maxG) * height}
              stroke="oklch(0.66 0.23 25 / 0.6)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x={4}
              y={height - (4 / maxG) * height - 4}
              fontSize="9"
              fill="oklch(0.66 0.23 25 / 0.9)"
              fontFamily="JetBrains Mono"
            >
              {tr("motionThreshold")}
            </text>
            <polyline
              points={points}
              fill="none"
              stroke={inAlert ? "oklch(0.66 0.23 25)" : "oklch(0.82 0.09 185)"}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="flex flex-col items-start pb-1">
          <span className="instr-label">G-FORCE</span>
          <span
            className={`instr-value text-xl leading-none ${inAlert ? "text-alert-red" : "text-nominal"}`}
          >
            {gForce.toFixed(2)}
          </span>
          <span className="instr-value text-[9px] text-muted-foreground">
            {ping ? "● PING <10ms" : `${tr("motionPeak")} ${peakG.toFixed(2)}G`}
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
        {motionPermission === "needs-permission" || motionPermission === "blocked" ? <button type="button" onClick={onRequestPermission} className="inline-flex items-center gap-1.5 border border-kavach/45 bg-kavach/10 px-2.5 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-kavach transition-colors hover:bg-kavach/20"><Smartphone className="h-3 w-3" />{tr("enableMotion")}</button> : <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase text-foreground/45"><ShieldAlert className="h-3 w-3" />{tr("motionMonitoring")}</span>}
        <button type="button" onClick={onSimulateImpact} disabled={!canSimulate} className="inline-flex items-center gap-1.5 border border-alert-red/45 bg-alert-red/10 px-2.5 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-alert-red transition-colors hover:bg-alert-red/20 disabled:cursor-not-allowed disabled:opacity-40"><MousePointer2 className="h-3 w-3" />{tr("simulateImpact")}</button>
      </div>
    </div>
  );
}
