/**
 * KAVACH — "Night Shift" sound engine.
 * Synthesized WebAudio cues are layered with generated AI voice alerts.
 * Voice clips are preloaded after the driver taps into the dashboard, so
 * safety guidance remains hands-free during a drive.
 */
import type { Language } from "@/lib/i18n";

let ctx: AudioContext | null = null;
let enabled = true;

export type VoiceAlert = "drowsiness" | "fcw" | "emergency" | "weather";

const ENGLISH_VOICE_ALERT_URLS: Record<VoiceAlert, string> = {
  drowsiness: "/manus-storage/kavach-tts-drowsy_a9d5804d.wav",
  fcw: "/manus-storage/kavach-tts-fcw_dbcd7eef.wav",
  emergency: "/manus-storage/kavach-tts-emergency_d6efcc0e.wav",
  weather: "/manus-storage/kavach-tts-weather_9758f8c7.wav",
};

const HINDI_VOICE_ALERT_URLS: Partial<Record<VoiceAlert, string>> = {
  drowsiness: "/manus-storage/kavach-tts-hi-drowsy_d2930bb0.wav",
  weather: "/manus-storage/kavach-tts-hi-weather_85230867.wav",
};
const HINDI_SPOKEN_ALERTS: Record<VoiceAlert, string> = {
  drowsiness: "ऊँघ आने के संकेत मिले हैं। कृपया आँखें सड़क पर रखें और सुरक्षित स्थान पर रुकें।",
  fcw: "सावधान। आगे वाहन है। तुरंत ब्रेक लगाइए।",
  emergency: "दुर्घटना का पता चला है। सहायता के लिए संदेश भेज दिया गया है। कृपया शांत रहें।",
  weather: "मौसम जोखिम बढ़ गया है। कृपया सुरक्षित गति कम करें और अधिक दूरी रखें।",
};

let voiceLanguage: Language = "en";
const voicePlayers = new Map<string, HTMLAudioElement>();
let activeVoice: HTMLAudioElement | null = null;
let activeDrowsinessOscillators: OscillatorNode[] = [];
let drowsinessRepeatTimer: number | null = null;
let drowsinessBurst = 0;

function getVoicePlayer(alert: VoiceAlert) {
  const key = `${voiceLanguage}:${alert}`;
  const existing = voicePlayers.get(key);
  if (existing) return existing;
  const url = voiceLanguage === "hi"
    ? HINDI_VOICE_ALERT_URLS[alert] ?? ENGLISH_VOICE_ALERT_URLS[alert]
    : ENGLISH_VOICE_ALERT_URLS[alert];
  const player = new Audio(url);
  player.preload = "auto";
  player.volume = 0.92;
  player.addEventListener("ended", () => {
    if (activeVoice === player) activeVoice = null;
  });
  voicePlayers.set(key, player);
  return player;
}

function stopBrowserSpeech() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function speakHindiFallback(alert: VoiceAlert) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  stopBrowserSpeech();
  const utterance = new SpeechSynthesisUtterance(HINDI_SPOKEN_ALERTS[alert]);
  utterance.lang = "hi-IN";
  utterance.rate = 0.92;
  utterance.pitch = 1;
  const hindiVoice = window.speechSynthesis
    .getVoices()
    .find((voice) => voice.lang.toLowerCase().startsWith("hi"));
  if (hindiVoice) utterance.voice = hindiVoice;
  window.speechSynthesis.speak(utterance);
}

/** Dynamic safety guidance replaces stale native speech so two spoken alerts
 * never overlap. This is used for weather and proximity hazards whose content
 * includes real-time telemetry rather than a fixed prerecorded instruction. */
function playDynamicGuidance(message: string, language: Language, fallback: VoiceAlert) {
  if (!enabled || typeof window === "undefined") return;
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    playVoiceAlert(fallback);
    return;
  }

  if (activeVoice) {
    activeVoice.pause();
    activeVoice.currentTime = 0;
    activeVoice = null;
  }
  stopBrowserSpeech();

  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
  utterance.rate = 0.94;
  utterance.pitch = 1.02;
  utterance.volume = 1;

  const languagePrefix = language === "hi" ? "hi" : "en";
  const voices = window.speechSynthesis.getVoices();
  const languageVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith(languagePrefix));
  const preference = language === "hi"
    ? ["google hindi", "microsoft heera", "lekha", "hindi female", "female"]
    : ["google uk english female", "google us english", "microsoft zira", "samantha", "victoria", "ava", "aria", "female"];
  const selectedVoice = (languageVoices.length ? languageVoices : voices).find((voice) =>
    preference.some((name) => voice.name.toLowerCase().includes(name))
  );
  if (selectedVoice) utterance.voice = selectedVoice;

  window.speechSynthesis.speak(utterance);
}

/** Dynamic weather guidance with current condition, visibility, and safe speed. */
export function playWeatherGuidance(message: string, language: Language) {
  playDynamicGuidance(message, language, "weather");
}

/** Dynamic blackspot alert speech. A new alert interrupts stale speech so a
 * caution message cannot talk over a later critical instruction. */
export function playBlackspotGuidance(message: string, language: Language) {
  playDynamicGuidance(message, language, "fcw");
}

/** Localized dynamic guidance for the head-pose safety channel. */
export function playHeadNodGuidance(message: string, language: Language) {
  playDynamicGuidance(message, language, "drowsiness");
}

/** Clear pending blackspot speech once the vehicle exits the active geofence. */
export function stopBlackspotGuidance() {
  if (activeVoice) {
    activeVoice.pause();
    activeVoice.currentTime = 0;
    activeVoice = null;
  }
  stopBrowserSpeech();
}

export function setVoiceLanguage(language: Language) {
  voiceLanguage = language;
  if (activeVoice) {
    activeVoice.pause();
    activeVoice.currentTime = 0;
    activeVoice = null;
  }
  stopBrowserSpeech();
}

/** Call inside a user gesture to preload/authorise AI voice guidance. */
export function primeVoiceAlerts() {
  if (typeof window === "undefined") return;
  (Object.keys(ENGLISH_VOICE_ALERT_URLS) as VoiceAlert[]).forEach((alert) => {
    if (voiceLanguage === "hi" && !HINDI_VOICE_ALERT_URLS[alert]) return;
    getVoicePlayer(alert).load();
  });
}

/** Play one concise AI safety instruction; an incoming alert replaces stale speech. */
export function playVoiceAlert(alert: VoiceAlert) {
  if (!enabled || typeof window === "undefined") return;
  if (voiceLanguage === "hi" && !HINDI_VOICE_ALERT_URLS[alert]) {
    if (activeVoice) {
      activeVoice.pause();
      activeVoice.currentTime = 0;
      activeVoice = null;
    }
    speakHindiFallback(alert);
    return;
  }
  stopBrowserSpeech();
  const player = getVoicePlayer(alert);
  if (activeVoice && activeVoice !== player) {
    activeVoice.pause();
    activeVoice.currentTime = 0;
  }
  player.pause();
  player.currentTime = 0;
  activeVoice = player;
  void player.play().catch(() => {
    /* Audio remains optional when a device/browser blocks autoplay. */
  });
}

function getCtx(): AudioContext {
  if (!ctx) {
    ctx = new (window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext)();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setSoundEnabled(v: boolean) {
  enabled = v;
  if (!v && activeVoice) {
    activeVoice.pause();
    activeVoice.currentTime = 0;
    activeVoice = null;
  }
  if (!v) {
    stopBrowserSpeech();
    stopDrowsinessAlarm();
  }
}
export function isSoundEnabled() {
  return enabled;
}

function blip(
  freq: number,
  startAt: number,
  duration: number,
  type: OscillatorType = "square",
  gain = 0.18,
  detune = 0
): OscillatorNode {
  const c = getCtx();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.detune.value = detune;
  g.gain.setValueAtTime(0, c.currentTime + startAt);
  g.gain.linearRampToValueAtTime(gain, c.currentTime + startAt + 0.008);
  g.gain.setValueAtTime(gain, c.currentTime + startAt + duration - 0.01);
  g.gain.linearRampToValueAtTime(0.0001, c.currentTime + startAt + duration);
  osc.connect(g).connect(c.destination);
  osc.start(c.currentTime + startAt);
  osc.stop(c.currentTime + startAt + duration + 0.02);
  return osc;
}

/** Stop the active closure alarm immediately when the driver's eyes reopen. */
export function stopDrowsinessAlarm() {
  if (drowsinessRepeatTimer) window.clearInterval(drowsinessRepeatTimer);
  drowsinessRepeatTimer = null;
  drowsinessBurst = 0;
  activeDrowsinessOscillators.forEach((oscillator) => {
    try {
      oscillator.stop();
    } catch {
      /* Oscillators which have already ended do not require further handling. */
    }
  });
  activeDrowsinessOscillators = [];
}

/* Loud, persistent two-tone drowsiness siren. Once the 2 s eye-closure policy
 * is reached it repeats until the vision loop confirms sustained eye reopening. */
export function playDrowsinessAlarm() {
  if (!enabled || typeof window === "undefined") return;
  stopDrowsinessAlarm();
  const playBurst = () => {
    if (!enabled) return;
    const escalation = Math.min(0.48, 0.32 + drowsinessBurst * 0.035);
    const harmonics = Math.min(0.34, 0.22 + drowsinessBurst * 0.02);
    for (let i = 0; i < 8; i++) {
      const rising = i % 2 === 0;
      const tone = rising ? 1160 : 1540;
      activeDrowsinessOscillators.push(
        blip(tone, i * 0.18, 0.13, "sawtooth", escalation),
        blip(tone + 520, i * 0.18 + 0.065, 0.105, "square", harmonics)
      );
    }
    drowsinessBurst += 1;
  };
  playBurst();
  drowsinessRepeatTimer = window.setInterval(playBurst, 1500);
}

/* Dual-tone short chirp — Forward Collision Warning */
export function playFCWChirp() {
  if (!enabled) return;
  blip(1200, 0, 0.09, "sawtooth", 0.2);
  blip(900, 0.12, 0.12, "sawtooth", 0.2);
}

/* Urgent rapid pattern — FCW critical state. Distinct from a crash alarm: it
 * commands braking without implying that an impact has already occurred. */
export function playFCWEmergency() {
  if (!enabled) return;
  for (let i = 0; i < 5; i++) {
    blip(1950, i * 0.16, 0.075, "square", 0.2);
    blip(1500, i * 0.16 + 0.08, 0.065, "square", 0.15);
  }
}

/* Calm three-note chime — high-risk area is inside the 500 m warning fence. */
export function playBlackspotWarning() {
  if (!enabled) return;
  blip(740, 0, 0.1, "sine", 0.18);
  blip(988, 0.13, 0.11, "sine", 0.18);
  blip(1245, 0.27, 0.16, "sine", 0.2);
}

/* Urgent alert without the crash-impact thud — 150 m critical blackspot fence. */
export function playBlackspotSiren() {
  if (!enabled) return;
  for (let i = 0; i < 6; i++) {
    blip(1850, i * 0.24, 0.11, "square", 0.19);
    blip(1320, i * 0.24 + 0.12, 0.11, "square", 0.14);
  }
}

/* Hard two-stage alarm — crash detected */
export function playCrashAlarm() {
  if (!enabled) return;
  const c = getCtx();
  const t = c.currentTime;
  // low impact thud
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(160, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.35);
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.45);
  // siren pulses after the thud
  for (let i = 0; i < 8; i++) {
    blip(2100, 0.45 + i * 0.3, 0.14, "square", 0.18);
    blip(1550, 0.45 + i * 0.3 + 0.15, 0.14, "square", 0.12);
  }
}

/* Ticking pulse each second of the SOS countdown */
export function playSOSTick(fast = false) {
  if (!enabled) return;
  blip(fast ? 1300 : 1000, 0, 0.03, "square", 0.14);
}

/* Final triple-beep urgency when countdown nears zero */
export function playSOSFinal() {
  if (!enabled) return;
  blip(1400, 0, 0.1, "square", 0.22);
  blip(1400, 0.14, 0.1, "square", 0.22);
  blip(1800, 0.28, 0.28, "square", 0.24);
}

/* Warm two-note descending chime — "I'm Okay" dismiss */
export function playOkChime() {
  if (!enabled) return;
  blip(988, 0, 0.16, "triangle", 0.2);
  blip(659, 0.14, 0.3, "triangle", 0.2);
}

/* Success double-chime — SMS dispatched */
export function playDispatchChime() {
  if (!enabled) return;
  blip(880, 0, 0.12, "sine", 0.2);
  blip(1320, 0.14, 0.22, "sine", 0.2);
}

/* Soft click-beep — mode toggle */
export function playToggleClick() {
  if (!enabled) return;
  blip(660, 0, 0.06, "square", 0.1);
}

/* Subtle ping — accelerometer sensor signal (<10ms indicator) */
export function playSensorPing() {
  if (!enabled) return;
  blip(800, 0, 0.04, "sine", 0.06);
}
