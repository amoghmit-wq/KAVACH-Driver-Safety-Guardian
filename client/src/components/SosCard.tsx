/**
 * KAVACH — Post-accident SOS card with hands-free, browser-native cancellation.
 * Style: Night Shift urgency instrument with visible speech-recognition fallback.
 */
import { useState } from "react";
import { MapPin, MessageSquare, Mic, RotateCcw, ShieldCheck, Waves } from "lucide-react";
import type { GeoState, SosVoiceStatus } from "@/hooks/useKavach";
import { t, type Language } from "@/lib/i18n";

interface SosCardProps {
  seconds: number;
  dispatched: boolean;
  geo: GeoState;
  mapsUrl: string;
  onOverride: () => void;
  onManualDispatch: () => void;
  voiceStatus: SosVoiceStatus;
  voiceSupported: boolean;
  voiceTranscript: string;
  voiceError: string;
  onRetryVoice: () => void;
  onSimulateVoiceCancel: () => void;
  language: Language;
}

export default function SosCard({ seconds, dispatched, geo, mapsUrl, onOverride, onManualDispatch, voiceStatus, voiceSupported, voiceTranscript, voiceError, onRetryVoice, onSimulateVoiceCancel, language }: SosCardProps) {
  const [confirmHold, setConfirmHold] = useState(false);
  if (!dispatched) {
    const urgent = seconds <= 3;
    const listening = voiceStatus === "listening" || voiceStatus === "processing";
    const voiceTone = listening ? "border-nominal/45 bg-nominal/8" : voiceStatus === "error" || voiceStatus === "unsupported" ? "border-kavach/35 bg-kavach/5" : "border-border bg-background/50";
    return <div className={`panel relative overflow-hidden px-4 py-4 ${urgent ? "border-alert-red/70" : ""}`}>
      {urgent && <div className="absolute inset-0 bg-alert-red/10 alert-strobe" aria-hidden />}
      <div className="relative flex items-start gap-4">
        <div className={`relative flex h-20 w-20 shrink-0 items-center justify-center ${urgent ? "beacon-pulse" : ""}`}><svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" fill="none" stroke="oklch(0.66 0.23 25 / 0.25)" strokeWidth="4" /><circle cx="40" cy="40" r="34" fill="none" stroke="oklch(0.66 0.23 25)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(seconds / 10) * 213.6} 213.6`} /></svg><span className={`instr-value digit-pop text-3xl ${urgent ? "text-alert-red" : "text-foreground"}`}>{seconds}</span></div>
        <div className="min-w-0 flex-1"><span className="instr-label text-alert-red">{t(language, "sosDispatch")}</span><span className="instr-value mt-1 block text-sm text-foreground">{seconds === 0 ? t(language, "dispatching") : t(language, "dispatchingIn", { seconds })}</span><div className="mt-2 flex items-center gap-1.5 text-muted-foreground"><MapPin className="h-3 w-3" /><span className="instr-value text-[11px]">{geo.lat.toFixed(4)}, {geo.lng.toFixed(4)}</span></div>
          <div className="mt-3 flex flex-col gap-2"><button type="button" onClick={onOverride} onMouseDown={() => setConfirmHold(true)} onMouseUp={() => setConfirmHold(false)} onMouseLeave={() => setConfirmHold(false)} className={`rounded-lg bg-nominal px-4 py-2.5 text-center text-sm font-bold uppercase tracking-wider text-[oklch(0.15_0.02_185)] transition-all duration-150 ease-out active:scale-[0.96] hover:brightness-110 ${confirmHold ? "scale-[0.98]" : ""}`}>✓ {t(language, "imOkay")}</button><button type="button" onClick={onManualDispatch} className="rounded-lg border border-alert-red/60 bg-alert-red/15 px-4 py-2 text-center text-[12px] font-semibold uppercase tracking-wider text-alert-red transition-all duration-150 ease-out active:scale-[0.96] hover:bg-alert-red/25">{t(language, "dispatchNow")}</button></div>
          <div className={`mt-3 border p-2.5 ${voiceTone}`}><div className="flex items-center gap-2"><span className={`flex h-5 w-5 items-center justify-center rounded-full ${listening ? "bg-nominal/20 text-nominal" : "bg-kavach/15 text-kavach"}`}>{listening ? <Waves className="h-3 w-3" /> : <Mic className="h-3 w-3" />}</span><span className="font-mono text-[9px] font-bold uppercase tracking-[0.09em] text-foreground">{t(language, "sosVoiceListening")}</span><span className="ml-auto font-mono text-[8px] uppercase text-muted-foreground">{voiceStatus}</span></div><p className="mt-1.5 font-mono text-[9px] leading-relaxed text-muted-foreground">{voiceError || t(language, "sosVoiceListeningHint")}</p>{voiceTranscript && <p className="mt-2 border-t border-border/60 pt-2 font-mono text-[9px] text-foreground/80"><span className="text-kavach">{t(language, "sosVoiceTranscript")} · </span>“{voiceTranscript}”</p>}<div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={onRetryVoice} disabled={!voiceSupported || listening} className="inline-flex items-center gap-1 border border-border bg-background/50 px-2 py-1 font-mono text-[8px] font-bold uppercase text-foreground/70 disabled:opacity-40"><RotateCcw className="h-3 w-3" />{t(language, "sosVoiceRetry")}</button><button type="button" onClick={onSimulateVoiceCancel} className="border border-nominal/40 bg-nominal/10 px-2 py-1 font-mono text-[8px] font-bold uppercase text-nominal">{t(language, "sosVoiceSimulate")}</button></div></div>
        </div>
      </div>
    </div>;
  }
  return <div className="panel border-nominal/40 px-4 py-4"><div className="flex items-center gap-3 pb-2"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-nominal/15"><ShieldCheck className="h-5 w-5 text-nominal" /></div><div><span className="instr-label text-nominal">{t(language, "sosDispatched")}</span><span className="instr-value block text-sm text-foreground">{t(language, "emergencyNotified")}</span></div></div><div className="mt-2 rounded-md border border-border bg-background/60 p-3"><div className="instr-label pb-1">{t(language, "smsPayload")}</div><pre className="instr-value whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground">{`EMERGENCY: Driver incapacitated.\nCrash detected at\n${mapsUrl}\nETA request: Ambulance + nearest unit`}</pre></div><div className="mt-3 grid grid-cols-2 gap-2"><a href={mapsUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-md border border-border bg-background/50 py-2 text-[11px] font-medium uppercase tracking-wider text-foreground transition-all duration-150 active:scale-[0.97] hover:border-kavach/50"><MapPin className="h-3.5 w-3.5 text-kavach" />{t(language, "openLocation")}</a><button type="button" onClick={() => window.open(`sms:?&body=${encodeURIComponent(`EMERGENCY: Crash at ${mapsUrl}`)}`, "_self")} className="flex items-center justify-center gap-1.5 rounded-md border border-border bg-background/50 py-2 text-[11px] font-medium uppercase tracking-wider text-foreground transition-all duration-150 active:scale-[0.97] hover:border-kavach/50"><MessageSquare className="h-3.5 w-3.5 text-kavach" />{t(language, "smsFallback")}</button></div></div>;
}
