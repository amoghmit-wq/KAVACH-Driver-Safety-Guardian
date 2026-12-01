/**
 * KAVACH — Alert log (status bar). Shows recent phase events.
 * Style: Night Shift — mono timestamps, severity color coding.
 */
import { Bell, BellOff, TriangleAlert, CircleAlert } from "lucide-react";
import type { AlertLogEntry, Phase } from "@/hooks/useKavach";

interface AlertLogProps {
  entries: AlertLogEntry[];
  phase: Phase;
}

const PHASE_LABELS: Record<Phase, string> = {
  pre: "PREVENTION",
  mid: "CRASH DETECT",
  post: "EMERGENCY",
};

const SEV_COLORS: Record<AlertLogEntry["severity"], string> = {
  info: "text-nominal",
  warn: "text-kavach",
  critical: "text-alert-red",
};

export default function AlertLog({ entries, phase }: AlertLogProps) {
  return (
    <div className="panel px-4 py-3">
      <div className="flex items-center justify-between pb-2">
        <span className="instr-label flex items-center gap-1.5">
          <Bell className="h-3 w-3" />
          Alert Log — {PHASE_LABELS[phase]}
        </span>
        <span className="instr-value text-[11px] text-muted-foreground">
          LAST {entries.length} EVENTS
        </span>
      </div>
      <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
        {entries.length === 0 && (
          <div className="flex items-center gap-2 py-2 text-muted-foreground">
            <BellOff className="h-3.5 w-3.5" />
            <span className="instr-value text-[11px]">No alerts yet — all systems nominal.</span>
          </div>
        )}
        {entries.map((e) => (
          <div key={e.id} className="flex items-start gap-2 rounded-md bg-background/40 px-2 py-1.5">
            {e.severity === "critical" ? (
              <CircleAlert className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${SEV_COLORS[e.severity]}`} />
            ) : (
              <TriangleAlert className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${SEV_COLORS[e.severity]}`} />
            )}
            <span className="instr-value text-[10px] text-muted-foreground/70">{e.time}</span>
            <span className={`instr-value text-[11px] ${SEV_COLORS[e.severity]}`}>{e.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
