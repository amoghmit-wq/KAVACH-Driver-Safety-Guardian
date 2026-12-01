/**
 * KAVACH — Evidence Vault card.
 * Style: Night Shift Automotive HUD Minimalism — restrained slate telemetry,
 * amber only for a sealed incident, and red reserved for the explicit wipe action.
 */
import { Camera, Database, LockKeyhole, MapPin, ShieldCheck, Trash2 } from "lucide-react";
import type { EvidenceVaultTelemetry } from "@/hooks/useKavach";
import type { Language } from "@/lib/i18n";

interface EvidenceVaultProps {
  telemetry: EvidenceVaultTelemetry;
  language: Language;
  onWipe: () => void;
}

export default function EvidenceVault({ telemetry, language, onWipe }: EvidenceVaultProps) {
  const hi = language === "hi";
  const sealed = telemetry.status === "preserved";
  const buffering = telemetry.status === "buffering";
  const status = sealed
    ? (hi ? "घटना रिकॉर्ड सुरक्षित" : "INCIDENT RECORD SEALED")
    : buffering
      ? (hi ? "अस्थायी बफर सक्रिय" : "VOLATILE BUFFER ACTIVE")
      : telemetry.status === "wiped"
        ? (hi ? "डेटा सुरक्षित रूप से मिटाया गया" : "VOLATILE DATA WIPED")
        : (hi ? "रोड कैमरा की प्रतीक्षा" : "AWAITING ROAD CAMERA");

  return (
    <section className={`panel overflow-hidden border-l-2 ${sealed ? "border-l-kavach" : "border-l-border"}`}>
      <div className="flex items-start justify-between gap-3 border-b border-border/70 px-4 py-3">
        <div>
          <p className="instr-label text-foreground/55">EV_08 · {hi ? "घटना साक्ष्य" : "INCIDENT EVIDENCE"}</p>
          <h2 className="mt-1 flex items-center gap-2 font-sora text-sm font-bold uppercase tracking-wide text-foreground"><Database className="h-4 w-4 text-kavach" />{hi ? "एविडेंस वॉल्ट" : "Evidence Vault"}</h2>
        </div>
        <span className={`instr-value border px-2 py-1 text-[8px] uppercase ${sealed ? "border-kavach/55 bg-kavach/10 text-kavach" : buffering ? "border-nominal/40 bg-nominal/10 text-nominal" : "border-border text-foreground/50"}`}>{status}</span>
      </div>

      <div className="grid grid-cols-3 divide-x divide-border/70 bg-black/15">
        <div className="px-3 py-2.5"><p className="instr-label text-[8px]">{hi ? "बफर" : "BUFFER"}</p><p className="mt-1 font-mono text-base font-bold text-foreground">{telemetry.framesBuffered}/{telemetry.retentionSeconds}s</p></div>
        <div className="px-3 py-2.5"><p className="instr-label text-[8px]">{hi ? "सुरक्षित" : "SEALED"}</p><p className={`mt-1 font-mono text-base font-bold ${sealed ? "text-kavach" : "text-foreground/60"}`}>{telemetry.retainedFrames}</p></div>
        <div className="px-3 py-2.5"><p className="instr-label text-[8px]">{hi ? "स्टोरेज" : "STORAGE"}</p><p className="mt-1 font-mono text-[10px] font-bold text-foreground/75">RAM ONLY</p></div>
      </div>

      <div className="space-y-2.5 p-4">
        <p className="flex items-start gap-2 font-mono text-[9px] leading-relaxed text-foreground/60"><Camera className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground/45" />{hi ? "लाइव रोड कैमरा चालू होने पर केवल 10 सेकंड के छोटे फ्रेम अस्थायी मेमोरी में रखे जाते हैं।" : "When the live road camera is on, only ten seconds of low-resolution frames are held in temporary memory."}</p>
        {sealed && <div className="space-y-1.5 border-y border-kavach/20 py-2 font-mono text-[9px] text-foreground/70"><p className="flex items-center gap-1.5"><MapPin className="h-3 w-3 text-kavach" />{telemetry.location ?? "GPS pending"}</p><p className="flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-kavach" />{hi ? "प्लेट/OCR: प्रोटोटाइप में उपलब्ध नहीं" : "Plate/OCR: not enabled in browser prototype"}</p><p className="flex items-center gap-1.5"><LockKeyhole className="h-3 w-3 text-kavach" />{hi ? "क्लाउड अपलोड: सक्षम नहीं" : "Cloud upload: not enabled"}</p></div>}
        {(buffering || sealed) && <button type="button" onClick={onWipe} className="flex w-full items-center justify-center gap-1.5 border border-alert-red/45 bg-alert-red/8 px-3 py-2 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-alert-red transition-colors hover:bg-alert-red/15 active:scale-[0.98]"><Trash2 className="h-3.5 w-3.5" />{hi ? "साक्ष्य रद्द करें और मिटाएँ" : "Cancel & wipe volatile evidence"}</button>}
        <p className="font-mono text-[8px] leading-relaxed text-foreground/40">{hi ? "डेमो सीमा: डेटा टैब बंद करने, पेज रीलोड करने, या रद्द करने पर नष्ट हो जाता है।" : "Prototype boundary: data is erased on cancellation, reload, or tab close; it is never uploaded from this browser build."}</p>
      </div>
    </section>
  );
}
