/**
 * KAVACH — Passive Drive HUD module.
 * Style: Night Shift Automotive HUD Minimalism; compact telemetry and amber command controls.
 * Browser-only: GPS controls an explicitly simulated DND, message, and call experience.
 */
import { BatteryCharging, BellOff, CarFront, Cpu, Gauge, MessageSquare, PhoneCall, Play, Power, ShieldAlert, ShieldCheck, Thermometer, TimerReset, Wifi } from "lucide-react";
import type { Language } from "@/lib/i18n";
import type { PassiveDriveTelemetry } from "@/hooks/useKavach";

interface PassiveDriveProps {
  telemetry: PassiveDriveTelemetry;
  onToggle: () => void;
  onSetSpeed: (speed: number) => void;
  onSimulateDrive: () => void;
  onSimulateStop: () => void;
  onSimulateCall: () => void;
  onSimulateText: () => void;
  onSimulateCriticalContact: () => void;
  onRunAutoTest: () => void;
  language: Language;
}

const COPY = {
  en: {
    title: "PASSIVE DRIVE", subtitle: "SPEED-DRIVEN SAFETY SESSION", arm: "ARM PASSIVE DRIVE", disarm: "DISARM SESSION", browser: "WEB PROTOTYPE · SIMULATED", native: "SIMULATED DEVICE ACTIONS", speed: "PITCH SPEED OVERRIDE", liveSpeed: "LIVE SPEED / SOURCE", dnd: "SMART DRIVING DND", autoReply: "AUTO-REPLY ACTIVE", call: "INCOMING CALL", text: "INCOMING TEXT", critical: "CRITICAL CONTACT ×2", drive: "SIMULATE DRIVE", stop: "SIMULATE STOP", autoTest: "RUN HANDS-FREE TEST", testing: "AUTO TEST RUNNING", testComplete: "AUTO TEST VERIFIED", override: "URGENT CALL OVERRIDE", overrideBody: "Second call from the same contact within two minutes is permitted through the simulated DND layer.", battery: "BATTERY", cpu: "CPU", thermal: "THERMAL", gps: "GPS POLL", camera: "CAMERA", nativeNote: "Browser simulation only: no real ringtone, system DND, SMS, or call control is changed. Consented GPS speed drives this demonstrable safety state.",
  },
  hi: {
    title: "पैसिव ड्राइव", subtitle: "गति-आधारित सेफ्टी सेशन", arm: "पैसिव ड्राइव चालू करें", disarm: "सेशन बंद करें", browser: "वेब प्रोटोटाइप · सिम्युलेटेड", native: "सिम्युलेटेड डिवाइस एक्शन", speed: "पिच स्पीड ओवरराइड", liveSpeed: "लाइव स्पीड / स्रोत", dnd: "स्मार्ट ड्राइविंग डीएनडी", autoReply: "ऑटो-रिप्लाई सक्रिय", call: "इनकमिंग कॉल", text: "इनकमिंग मैसेज", critical: "क्रिटिकल कॉन्टैक्ट ×2", drive: "ड्राइव सिम्युलेट", stop: "स्टॉप सिम्युलेट", autoTest: "हैंड्स-फ्री टेस्ट चलाएँ", testing: "ऑटो टेस्ट चल रहा है", testComplete: "ऑटो टेस्ट सत्यापित", override: "अत्यावश्यक कॉल ओवरराइड", overrideBody: "दो मिनट में एक ही संपर्क की दूसरी कॉल सिम्युलेटेड डीएनडी लेयर से अनुमति पाती है।", battery: "बैटरी", cpu: "सीपीयू", thermal: "थर्मल", gps: "जीपीएस पोल", camera: "कैमरा", nativeNote: "केवल ब्राउज़र सिमुलेशन: असली रिंगटोन, सिस्टम डीएनडी, एसएमएस या कॉल कंट्रोल नहीं बदला जाता। सहमति वाली GPS गति इस डेमो सुरक्षा स्थिति को चलाती है।",
  },
} as const;

const stateTone: Record<PassiveDriveTelemetry["state"], string> = { off: "text-muted-foreground border-border bg-background/50", armed: "text-kavach border-kavach/35 bg-kavach/10", active: "text-nominal border-nominal/40 bg-nominal/10", stationary: "text-foreground/75 border-border bg-background/50" };

export default function PassiveDrive({ telemetry, onToggle, onSetSpeed, onSimulateDrive, onSimulateStop, onSimulateCall, onSimulateText, onSimulateCriticalContact, onRunAutoTest, language }: PassiveDriveProps) {
  const c = COPY[language];
  const dndValue = telemetry.dndStatus === "requested" ? "ACTIVE" : telemetry.dndStatus === "pending" ? "ARMING" : "STANDBY";
  const stateValue = telemetry.state === "off" ? "OFFLINE" : telemetry.state === "armed" ? "PASSIVE ARMED" : telemetry.state === "active" ? "ACTIVE SAFETY" : "STATIONARY";
  const sourceValue = telemetry.speedSource === "gps" ? "GPS" : telemetry.speedSource === "diagnostic" ? "AUTO TEST" : "PITCH";
  const resourceRows = [[BatteryCharging, c.battery, telemetry.enabled ? "94% · SAVER" : "94%", "text-nominal"], [Cpu, c.cpu, telemetry.state === "active" ? "VISION READY" : "THROTTLED", telemetry.state === "active" ? "text-kavach" : "text-foreground/75"], [Thermometer, c.thermal, "NOMINAL", "text-nominal"], [Wifi, c.gps, telemetry.state === "active" ? "8 SEC" : "30 SEC", "text-kavach"], [Gauge, c.camera, telemetry.state === "active" ? "ACTIVE" : "PAUSED", telemetry.state === "active" ? "text-nominal" : "text-foreground/75"]] as const;

  return <section className="panel relative overflow-hidden p-4">
    <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(oklch(0.78_0.16_75/0.08)_1px,transparent_1px),linear-gradient(90deg,oklch(0.78_0.16_75/0.08)_1px,transparent_1px)] [background-size:22px_22px]" />
    <div className="relative">
      <div className="flex items-start justify-between gap-3 border-b border-kavach/20 pb-3"><div><div className="flex items-center gap-2"><CarFront className="h-4 w-4 text-kavach" /><span className="instr-label text-kavach">{c.title}</span></div><p className="mt-1 font-mono text-[9px] uppercase tracking-[0.13em] text-muted-foreground">{c.subtitle}</p></div><span className={`instr-value rounded border px-2 py-1 text-[9px] font-bold uppercase ${stateTone[telemetry.state]}`}>{stateValue}</span></div>
      <button type="button" onClick={onToggle} className={`mt-3 flex w-full items-center justify-center gap-2 rounded-md border py-2.5 text-[10px] font-bold uppercase tracking-wider transition-all duration-150 active:scale-[0.97] ${telemetry.enabled ? "border-alert-red/55 bg-alert-red/10 text-alert-red hover:bg-alert-red/20" : "border-kavach/55 bg-kavach/10 text-kavach hover:bg-kavach/20"}`}><Power className="h-3.5 w-3.5" />{telemetry.enabled ? c.disarm : c.arm}</button>
      <div className="mt-3 grid grid-cols-2 gap-2"><div className="border border-border/70 bg-black/20 p-2.5"><span className="instr-label block text-[8px] text-muted-foreground">{c.liveSpeed}</span><span className="mt-1 block font-mono text-sm font-bold text-foreground">{telemetry.speedKmh.toFixed(0)} <small className="text-[9px] text-muted-foreground">KM/H · {sourceValue}</small></span></div><div className="border border-border/70 bg-black/20 p-2.5"><span className="instr-label block text-[8px] text-muted-foreground">{c.dnd}</span><span className={`mt-1 block font-mono text-sm font-bold ${telemetry.dndStatus === "requested" ? "text-nominal" : "text-foreground/75"}`}>{dndValue}</span></div></div>
      {telemetry.dndStatus === "requested" && <div className="mt-3 flex items-center gap-2 border border-nominal/35 bg-nominal/8 px-2.5 py-2"><MessageSquare className="h-3.5 w-3.5 shrink-0 text-nominal" /><p className="font-mono text-[9px] leading-relaxed text-nominal"><span className="font-bold">{c.autoReply} · </span>I am currently driving with Edge-AI Safety Mode active.</p></div>}
      <div className="mt-3 border-y border-border/70 py-3"><div className="flex items-center justify-between gap-3"><span className="instr-label text-[8px] text-muted-foreground">{c.speed}</span><span className="font-mono text-[10px] text-kavach">{telemetry.speedKmh.toFixed(0)} KM/H</span></div><input aria-label={c.speed} className="mt-2 w-full accent-[oklch(0.78_0.16_75)]" type="range" min="0" max="80" step="1" value={telemetry.speedKmh} onChange={(event) => onSetSpeed(Number(event.target.value))} disabled={!telemetry.enabled} /><div className="mt-2 grid grid-cols-2 gap-2"><button type="button" disabled={!telemetry.enabled} onClick={onSimulateDrive} className="flex items-center justify-center gap-1.5 border border-kavach/35 bg-kavach/10 px-2 py-2 font-mono text-[9px] font-bold uppercase text-kavach disabled:opacity-40"><TimerReset className="h-3 w-3" />{c.drive}</button><button type="button" disabled={!telemetry.enabled} onClick={onSimulateStop} className="flex items-center justify-center gap-1.5 border border-border bg-background/60 px-2 py-2 font-mono text-[9px] font-bold uppercase text-foreground/75 disabled:opacity-40"><TimerReset className="h-3 w-3" />{c.stop}</button></div></div>
      <button type="button" disabled={!telemetry.enabled || telemetry.autoTestStatus === "running"} onClick={onRunAutoTest} className="mt-3 flex w-full items-center justify-center gap-2 border border-kavach/45 bg-kavach/10 py-2 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-kavach transition-all hover:bg-kavach/20 disabled:cursor-not-allowed disabled:opacity-45"><Play className="h-3 w-3" />{telemetry.autoTestStatus === "running" ? c.testing : telemetry.autoTestStatus === "complete" ? c.testComplete : c.autoTest}</button>
      <div className="mt-3 grid grid-cols-3 gap-2"><button type="button" disabled={!telemetry.enabled} onClick={onSimulateCall} className="flex flex-col items-center gap-1 border border-border bg-background/50 px-1 py-2 text-[8px] font-mono uppercase text-foreground/75 disabled:opacity-40"><PhoneCall className="h-3.5 w-3.5 text-kavach" />{c.call}</button><button type="button" disabled={!telemetry.enabled} onClick={onSimulateText} className="flex flex-col items-center gap-1 border border-border bg-background/50 px-1 py-2 text-[8px] font-mono uppercase text-foreground/75 disabled:opacity-40"><MessageSquare className="h-3.5 w-3.5 text-kavach" />{c.text}</button><button type="button" disabled={!telemetry.enabled} onClick={onSimulateCriticalContact} className={`flex flex-col items-center gap-1 border px-1 py-2 text-[8px] font-mono uppercase disabled:opacity-40 ${telemetry.criticalOverride ? "border-alert-red/60 bg-alert-red/10 text-alert-red" : "border-border bg-background/50 text-foreground/75"}`}><ShieldCheck className="h-3.5 w-3.5 text-alert-red" />{c.critical}</button></div>
      {telemetry.overrideModal && <div role="alert" className="mt-3 border border-alert-red/60 bg-alert-red/10 p-2.5"><div className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-alert-red" /><span className="font-mono text-[10px] font-bold uppercase tracking-[0.09em] text-alert-red">{c.override}</span></div><p className="mt-1.5 font-mono text-[9px] leading-relaxed text-foreground/75">{telemetry.overrideCaller ?? "Emergency Contact"} · {c.overrideBody}</p></div>}
      <div className="mt-3 grid grid-cols-5 gap-px border border-border/60 bg-border/60">{resourceRows.map(([Icon, label, value, tone]) => <div key={label} className="min-w-0 bg-[oklch(0.13_0.012_265)] px-1.5 py-2"><Icon className="h-3 w-3 text-kavach" /><span className="mt-1 block truncate font-mono text-[7px] uppercase text-muted-foreground">{label}</span><span className={`mt-0.5 block truncate font-mono text-[8px] font-bold ${tone}`}>{value}</span></div>)}</div>
      <div className="mt-3 flex items-start gap-2 border-l-2 border-kavach/60 bg-kavach/5 px-2.5 py-2"><BellOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kavach" /><p className="font-mono text-[9px] leading-relaxed text-foreground/65"><span className="text-kavach">{c.native} · </span>{c.nativeNote}</p></div>
      {telemetry.lastEvent && <p className="mt-2 border-t border-border/60 pt-2 font-mono text-[9px] text-foreground/60">EVENT · {telemetry.lastEvent}</p>}
    </div>
  </section>;
}
