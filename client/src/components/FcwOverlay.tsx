/**
 * KAVACH — Forward Collision Warning overlay (pre-accident).
 * Risk-aware bounding box on the road-ahead camera area.
 * Style: Night Shift — amber/red beacon box, mono telemetry labels.
 */
import { CarFront, TriangleAlert } from "lucide-react";
import { t, type Language } from "@/lib/i18n";
import type { FcwRisk } from "@/hooks/useKavach";

interface FcwOverlayProps {
  risk: FcwRisk;
  language: Language;
  ttcSeconds: number;
  distanceM: number;
  boxHeightPct: number;
}

export default function FcwOverlay({ risk, language, ttcSeconds, distanceM, boxHeightPct }: FcwOverlayProps) {
  if (risk === "safe") return null;
  const critical = risk === "critical";
  const tone = critical ? "alert-red" : "kavach";
  const label = critical ? t(language, "fcwCritical") : t(language, "fcwClosing");
  const boxWidth = Math.min(74, Math.max(34, boxHeightPct * 1.28));
  const boxHeight = Math.min(72, Math.max(30, boxHeightPct));
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center pb-4">
      {/* Bounding box on the feed */}
      <div
        className={`pointer-events-none absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 border-2 border-${tone} ${critical ? "beacon-pulse shadow-[0_0_30px_oklch(0.66_0.23_25/0.5)]" : "shadow-[0_0_24px_oklch(0.78_0.16_75/0.34)]"}`}
        style={{ width: `${boxWidth}%`, height: `${boxHeight}%` }}
      >
        <div className={`absolute -top-7 left-0 flex items-center gap-2 bg-${tone} px-2.5 py-1`}>
          <CarFront className="h-3.5 w-3.5 text-white" />
          <span className="instr-value text-[11px] font-bold uppercase text-white">
            {Math.round(distanceM)} M · TTC {ttcSeconds.toFixed(1)} S
          </span>
        </div>
        {/* Corner brackets */}
        <div className={`absolute left-0 top-0 h-6 w-6 border-l-4 border-t-4 border-${tone}`} />
        <div className={`absolute right-0 top-0 h-6 w-6 border-r-4 border-t-4 border-${tone}`} />
        <div className={`absolute bottom-0 left-0 h-6 w-6 border-b-4 border-l-4 border-${tone}`} />
        <div className={`absolute bottom-0 right-0 h-6 w-6 border-b-4 border-r-4 border-${tone}`} />
      </div>
      <div className={`flex items-center gap-2 bg-${tone} px-3 py-1.5 shadow-lg`}>
        {critical && <TriangleAlert className="h-3.5 w-3.5 text-white" />}
        <span className="instr-value text-[12px] font-bold uppercase text-white">{label}</span>
      </div>
    </div>
  );
}
