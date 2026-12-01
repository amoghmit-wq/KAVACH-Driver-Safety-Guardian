/**
 * KAVACH — Personalized first-session welcome overlay.
 * Style: Night Shift Automotive HUD Minimalism. A shield-led briefing card
 * presents readiness, safety channels, and a clear command to start driving.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, CarFront, Eye, MapPinned, ShieldCheck, Siren, Volume2, VolumeX } from "lucide-react";
import type { Language } from "@/lib/i18n";
import { t } from "@/lib/i18n";
import { canSpeakWelcome, speakWelcome, stopWelcomeSpeech, type WelcomeSpeechState } from "@/lib/welcomeSpeech";

export default function WelcomeOverlay({
  language,
  driverName,
  autoSpeak,
  onDismiss,
}: {
  language: Language;
  driverName: string;
  autoSpeak: boolean;
  onDismiss: () => void;
}) {
  const [speechState, setSpeechState] = useState<WelcomeSpeechState>(() => canSpeakWelcome() ? "idle" : "unavailable");
  const speechStartedRef = useRef(false);
  const tr = (key: string, replacements?: Record<string, string | number>) => t(language, key, replacements);

  const playWelcome = useCallback(() => {
    const started = speakWelcome({
      driverName,
      language,
      onStart: () => {
        speechStartedRef.current = true;
        setSpeechState("speaking");
      },
      onEnd: () => setSpeechState("idle"),
    });
    if (!started) setSpeechState("unavailable");
  }, [driverName, language]);

  useEffect(() => {
    if (!autoSpeak) return;
    const timer = window.setTimeout(playWelcome, 220);
    const resumeFromInteraction = () => {
      if (!speechStartedRef.current) playWelcome();
    };
    window.addEventListener("pointerdown", resumeFromInteraction, { once: true });
    window.speechSynthesis?.addEventListener?.("voiceschanged", playWelcome, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", resumeFromInteraction);
      window.speechSynthesis?.removeEventListener?.("voiceschanged", playWelcome);
      stopWelcomeSpeech();
    };
  }, [autoSpeak, playWelcome]);

  const stopAudio = () => {
    stopWelcomeSpeech();
    setSpeechState("idle");
  };

  const dismiss = () => {
    stopAudio();
    onDismiss();
  };

  const pillars = [
    { icon: Eye, title: tr("welcomeEyeTitle"), detail: tr("welcomeEyeDetail") },
    { icon: CarFront, title: tr("welcomeFcwTitle"), detail: tr("welcomeFcwDetail") },
    { icon: MapPinned, title: tr("welcomeBlackspotTitle"), detail: tr("welcomeBlackspotDetail") },
    { icon: Siren, title: tr("welcomeResponseTitle"), detail: tr("welcomeResponseDetail") },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/78 px-3 py-3 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="welcome-title" onPointerDown={() => { if (speechState !== "speaking") playWelcome(); }}>
      <section className="relative w-full max-w-2xl overflow-hidden border border-kavach/55 bg-[linear-gradient(135deg,oklch(0.14_0.018_265/0.98),oklch(0.095_0.01_265/0.99)_58%)] shadow-[0_28px_90px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(245,166,35,0.16)]">
        <div className="pointer-events-none absolute inset-0 opacity-45 [background-image:linear-gradient(oklch(0.78_0.16_75/0.055)_1px,transparent_1px),linear-gradient(90deg,oklch(0.78_0.16_75/0.055)_1px,transparent_1px)] [background-size:32px_32px]" />
        <div className="relative border-b border-kavach/30 px-5 py-3 sm:px-7">
          <div className="flex items-center justify-between gap-3">
            <span className="instr-label text-kavach">KAVACH / SAFETY BRIEFING</span>
            <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-nominal"><span className="h-1.5 w-1.5 rounded-full bg-nominal shadow-[0_0_10px_currentColor]" />{tr("welcomeReady")}</span>
          </div>
        </div>
        <div className="relative px-5 py-6 sm:px-7 sm:py-8">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center border border-kavach/70 bg-kavach/10 text-kavach shadow-[0_0_0_6px_oklch(0.78_0.16_75/0.05)]"><ShieldCheck className="h-7 w-7" /></div>
            <div>
              <p className="instr-label text-kavach">{tr("welcomeKicker")}</p>
              <h1 id="welcome-title" className="mt-1 font-sora text-2xl font-bold tracking-[-0.04em] text-foreground sm:text-3xl">{tr("welcomeBack", { name: driverName })}</h1>
              <p className="mt-2 max-w-xl font-mono text-xs leading-relaxed text-muted-foreground sm:text-sm">{tr("welcomeIntro")}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-px border border-border bg-border sm:grid-cols-2">
            {pillars.map(({ icon: Icon, title, detail }) => <div key={title} className="bg-[oklch(0.11_0.012_265)] p-4"><Icon className="h-4 w-4 text-kavach" /><p className="mt-3 font-sora text-sm font-bold uppercase tracking-wide text-foreground/90">{title}</p><p className="mt-1 font-mono text-[11px] leading-relaxed text-muted-foreground">{detail}</p></div>)}
          </div>

          <div className="mt-5 border-l-2 border-nominal/70 bg-nominal/5 px-4 py-3 font-mono text-xs leading-relaxed text-foreground/75">{tr("welcomeAssurance")}</div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-border/70 py-3">
            <div className="flex items-center gap-2 text-[11px] font-mono text-foreground/70">
              {speechState === "speaking" ? <Volume2 className="h-4 w-4 animate-pulse text-kavach" /> : <Volume2 className="h-4 w-4 text-kavach/75" />}
              <span>{speechState === "speaking" ? tr("welcomeSpeaking") : speechState === "unavailable" ? tr("welcomeAudioUnavailable") : tr("welcomeAudioReady")}</span>
            </div>
            <button type="button" onClick={speechState === "speaking" ? stopAudio : playWelcome} disabled={speechState === "unavailable"} className="instr-value inline-flex items-center gap-1.5 border border-kavach/35 bg-kavach/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-kavach transition-all duration-150 active:scale-[0.96] hover:bg-kavach/15 disabled:cursor-not-allowed disabled:opacity-45">
              {speechState === "speaking" ? <><VolumeX className="h-3.5 w-3.5" />{tr("welcomeStopAudio")}</> : <><Volume2 className="h-3.5 w-3.5" />{tr("welcomePlayAudio")}</>}
            </button>
          </div>

          <button type="button" onClick={dismiss} className="mt-6 flex w-full items-center justify-center gap-2 border border-kavach bg-kavach px-5 py-4 font-sora text-sm font-bold uppercase tracking-[0.12em] text-black transition-all duration-150 active:scale-[0.98] hover:bg-[oklch(0.84_0.16_75)]"><ShieldCheck className="h-4 w-4" />{tr("welcomeStartSession")}</button>
        </div>
      </section>
    </div>
  );
}
