/**
 * KAVACH — "Night Shift" core state hook.
 * Manages the three phases (pre / mid / post accident), monitoring mode,
 * weather risk, geolocation, accelerometer simulation, SOS countdown,
 * and SMS dispatch payload. All alert sounds are fired from here.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  isSoundEnabled,
  setSoundEnabled,
  playCrashAlarm,
  playBlackspotGuidance,
  playDrowsinessAlarm,
  playHeadNodGuidance,
  playDispatchChime,
  stopDrowsinessAlarm,
  playBlackspotSiren,
  playBlackspotWarning,
  playFCWChirp,
  playFCWEmergency,
  playOkChime,
  playSensorPing,
  playSOSFinal,
  playSOSTick,
  playToggleClick,
  playVoiceAlert,
  playWeatherGuidance,
  primeVoiceAlerts,
  setVoiceLanguage,
  stopBlackspotGuidance,
} from "@/lib/sounds";
import { t, weatherLabel, type Language } from "@/lib/i18n";
import { toast } from "sonner";
import {
  BLACKSPOTS,
  assessBlackspots,
  formatBlackspotDistance,
  positionForSimulatedDistance,
  type BlackspotAlertLevel,
} from "@/lib/blackspots";
import {
  DEMO_WEATHER_PRESETS,
  weatherAdaptationFor,
  weatherStateFromOpenMeteo,
  type WeatherAdaptation,
  type WeatherCondition,
  type WeatherMode,
  type WeatherState,
  type WeatherSyncStatus,
} from "@/lib/liveWeather";

export type { WeatherAdaptation, WeatherCondition, WeatherMode, WeatherState, WeatherSyncStatus } from "@/lib/liveWeather";

export type Phase = "pre" | "mid" | "post";
export type MonitorMode = "passive" | "active";
export type PassiveDriveState = "off" | "armed" | "active" | "stationary";
export type FcwRisk = "safe" | "caution" | "critical";
export type FcwCameraStatus = "off" | "starting" | "live" | "unavailable";
export type MotionPermissionState = "unsupported" | "needs-permission" | "requesting" | "active" | "blocked";
export type SosVoiceStatus = "unsupported" | "idle" | "listening" | "processing" | "error" | "cancelled";
export type ModeProximity = "near" | "far" | "unavailable";
export type ModeLight = "dim" | "bright" | "unavailable";
export type ModeMotion = "still" | "moving" | "unknown";
export type ModeDiagnostic = "auto" | "pocket" | "dashboard";
export type EvidenceVaultStatus = "standby" | "buffering" | "preserved" | "wiped" | "unavailable";

export interface EvidenceVaultTelemetry {
  status: EvidenceVaultStatus;
  framesBuffered: number;
  retainedFrames: number;
  retentionSeconds: number;
  incidentAt: number | null;
  incidentG: number | null;
  source: "road-camera" | "none";
  location: string | null;
  plateStatus: "not-run" | "prototype";
  dispatchStatus: "local-only";
}

export interface AutoModeTelemetry {
  proximity: ModeProximity;
  light: ModeLight;
  motion: ModeMotion;
  battery: "normal" | "low" | "unavailable";
  batteryPercent: number | null;
  cameraState: "idle" | "requesting" | "streaming" | "blocked" | "unsupported" | "interrupted";
  diagnostic: ModeDiagnostic;
  reason: "pocket" | "dashboard" | "driving" | "standby";
}

interface SpeechRecognitionResultLike { isFinal: boolean; [index: number]: { transcript: string }; }
interface SpeechRecognitionEventLike { resultIndex: number; results: { length: number; [index: number]: SpeechRecognitionResultLike }; }
interface SpeechRecognitionErrorLike { error: string; }
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
type SpeechRecognitionWindow = Window & typeof globalThis & { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };

type MotionPermissionCapableEvent = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

const CRASH_G_THRESHOLD = 4;
const EVIDENCE_RETENTION_MS = 10_000;
const EVIDENCE_MAX_FRAMES = 10;

function initialMotionPermission(): MotionPermissionState {
  if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) return "unsupported";
  const MotionEvent = window.DeviceMotionEvent as MotionPermissionCapableEvent;
  return typeof MotionEvent.requestPermission === "function" ? "needs-permission" : "active";
}

export interface FcwTelemetry {
  distanceM: number;
  speedKmh: number;
  boxHeightPct: number;
  growthRate: number;
  ttcSeconds: number;
  risk: FcwRisk;
  latencyMs: number;
  cameraStatus: FcwCameraStatus;
  source: "simulation" | "camera";
}

export interface PassiveDriveTelemetry {
  enabled: boolean;
  state: PassiveDriveState;
  speedKmh: number;
  speedSource: "gps" | "pitch" | "diagnostic";
  dndStatus: "off" | "pending" | "requested";
  lastEvent: string;
  criticalOverride: boolean;
  overrideCaller: string | null;
  overrideModal: boolean;
  autoTestStatus: "idle" | "running" | "complete";
  browserSimulated: true;
}

const PASSIVE_DND_SPEED_KMH = 20;
const PASSIVE_CALL_WINDOW_MS = 120_000;
const PASSIVE_AUTO_REPLY = "I am currently driving with Edge-AI Safety Mode active.";
type BatteryManagerLike = { level: number; addEventListener: (type: "levelchange" | "chargingchange", listener: () => void) => void; removeEventListener: (type: "levelchange" | "chargingchange", listener: () => void) => void; };
type BatteryNavigator = Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
type ProximityEventLike = Event & { near?: boolean; value?: number; max?: number };
type AmbientLightSensorLike = EventTarget & { illuminance?: number; start: () => void; stop: () => void; };
type AmbientLightWindow = Window & typeof globalThis & { AmbientLightSensor?: new () => AmbientLightSensorLike };

function passiveTelemetryForSpeed(current: PassiveDriveTelemetry, speedKmh: number, speedSource: PassiveDriveTelemetry["speedSource"]): PassiveDriveTelemetry {
  const speed = Math.max(0, Math.round(speedKmh));
  const dndActive = current.enabled && speed > PASSIVE_DND_SPEED_KMH;
  return {
    ...current,
    speedKmh: speed,
    speedSource,
    state: !current.enabled ? "off" : dndActive ? "active" : speed <= 1 ? "stationary" : "armed",
    dndStatus: dndActive ? "requested" : "off",
    criticalOverride: dndActive ? current.criticalOverride : false,
  };
}

/* Recommended safe speed (km/h) per condition — visibility-gated rule.
 * Basis: 2-second perception-reaction rule — safe speed ≈ (visibility_m / 2) converted,
 * plus traction derating for wet surfaces (IRC/ADAS advisory practice). */
const VISIBILITY_METERS: Record<WeatherState["condition"], number> = {
  clear: 10000,
  cloudy: 8000,
  rain: 3000,
  storm: 1500,
  fog: 400,
  snow: 600,
};
const WET_DERATE: Record<WeatherState["condition"], number> = {
  clear: 1.0,
  cloudy: 1.0,
  rain: 0.4,
  storm: 0.4,
  fog: 0.65,
  snow: 0.25,
};

function simulatedBoxHeight(distanceM: number) {
  return Math.round(Math.min(72, Math.max(8, 10 + 70 * Math.exp(-distanceM / 12))));
}

function assessFcwTelemetry(
  current: Omit<FcwTelemetry, "ttcSeconds" | "risk">,
  weather: WeatherState
): FcwTelemetry {
  const adaptation = weatherAdaptationFor(weather.condition);
  const sensitivity = adaptation.multiplier;
  const speedMps = Math.max(0, current.speedKmh / 3.6);
  /* Relative closing speed uses simulated vehicle speed plus box-growth motion.
     It is a prototype envelope, not calibrated ranging or collision control. */
  const closingSpeedMps = Math.max(0.3, speedMps * 0.38 + current.growthRate * 80);
  const ttcSeconds = current.distanceM / closingSpeedMps;
  const cautionTtc = adaptation.fcwCautionTtcSeconds;
  const criticalTtc = 1.5 * sensitivity;
  const cautionBox = 35 / sensitivity;
  const criticalBox = 55 / sensitivity;
  const risk: FcwRisk =
    current.boxHeightPct >= criticalBox || (current.speedKmh > 4 && ttcSeconds <= criticalTtc)
      ? "critical"
      : current.boxHeightPct >= cautionBox || (current.speedKmh > 4 && ttcSeconds <= cautionTtc)
        ? "caution"
        : "safe";
  return { ...current, ttcSeconds, risk };
}

export function safeSpeedFor(weather: WeatherState, language: Language = "en"): { speed: number; advisory: string } {
  const visKm = VISIBILITY_METERS[weather.condition] / 1000;
  /* Advising rule: do not drive faster than you can see — speed (km/h) ≤
   * visibility (km) × 60, so the car travels no more than half of the visible
   * distance each minute; then traction-derate for wet surfaces. */
  let speed = Math.round(visKm * 60);
  speed = Math.round(speed * WET_DERATE[weather.condition]);
  speed = Math.min(speed, 100);
  const advisory =
    speed < 25
      ? t(language, "advisorySlow")
      : speed < 45
        ? t(language, "advisoryFog")
        : t(language, "advisoryWet");
  return { speed, advisory };
}

export interface GeoState {
  lat: number;
  lng: number;
  acquired: boolean;
}

export interface AlertLogEntry {
  id: number;
  time: string;
  phase: Phase;
  message: string;
  severity: "info" | "warn" | "critical";
}

const SOS_SECONDS = 15;

function normalizeSosTranscript(value: string) {
  return value
    .toLocaleLowerCase()
    .normalize("NFKC")
    .replace(/[’'`]/g, "")
    .replace(/[।,.!?;:—–-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* The recognition engine uses the active cockpit locale, but its transcript
 * can contain Hindi script, Hinglish/roman Hindi, or English. Keep this
 * confirmation list language-agnostic so a driver never has to change the
 * dashboard language before cancelling a live SOS countdown. */
function sosCancellationMatches(transcript: string) {
  const normalized = normalizeSosTranscript(transcript);
  const confirmations = [
    "i am okay", "im okay", "i am safe", "im safe", "i feel okay",
    "cancel sos", "cancel emergency", "cancel alert", "stop sos", "stop emergency", "stop alert",
    "मैं ठीक हूँ", "मैं ठीक हूं", "मैं ठीक हु", "मैं सुरक्षित हूँ", "मैं सुरक्षित हूं", "मैं सेफ हूँ", "मैं सेफ हूं",
    "एसओएस रद्द करो", "एसओएस कैंसिल करो", "अलर्ट बंद करो", "कैंसिल करो",
    "mai theek hun", "mai theek hoon", "mai theek hu", "mai thik hun", "mai thik hoon", "mai thik hu",
    "main theek hun", "main theek hoon", "main theek hu", "main thik hun", "main thik hoon", "main thik hu",
    "mein theek hun", "mein theek hoon", "mein theek hu", "mein thik hun", "mein thik hoon", "mein thik hu",
    "mai safe hun", "main safe hun", "mein safe hun", "sos cancel karo", "alert band karo", "cancel karo",
  ].map(normalizeSosTranscript);
  return confirmations.some((phrase) => normalized.includes(phrase));
}

export function useKavach() {
  const [phase, setPhase] = useState<Phase>("pre");
  const [mode, setMode] = useState<MonitorMode>("active");
  const [modeTelemetry, setModeTelemetry] = useState<AutoModeTelemetry>({ proximity: "unavailable", light: "unavailable", motion: "unknown", battery: "unavailable", batteryPercent: null, cameraState: "idle", diagnostic: "auto", reason: "standby" });
  const [soundOn, setSoundOn] = useState(true);
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window === "undefined") return "en";
    return window.localStorage.getItem("kavach-language") === "hi" ? "hi" : "en";
  });
  const [weatherIdx, setWeatherIdx] = useState(0);
  const [weatherMode, setWeatherMode] = useState<WeatherMode>("auto");
  const [autoWeather, setAutoWeather] = useState<WeatherState | null>(null);
  const [weatherSyncStatus, setWeatherSyncStatus] = useState<WeatherSyncStatus>("idle");
  const [weatherLocation, setWeatherLocation] = useState("");
  const [weatherLastSyncedAt, setWeatherLastSyncedAt] = useState<number | null>(null);
  const [weatherSyncError, setWeatherSyncError] = useState("");
  const [weatherOverrideAt, setWeatherOverrideAt] = useState<number | null>(null);
  const [weatherRefreshNonce, setWeatherRefreshNonce] = useState(0);
  const [geo, setGeo] = useState<GeoState>({ lat: 12.9716, lng: 77.5946, acquired: false });
  const [blackspotSimulation, setBlackspotSimulation] = useState({
    active: false,
    spotId: BLACKSPOTS[0].id,
    distanceM: 1000,
  });
  const [blackspotSpeedKmh, setBlackspotSpeedKmh] = useState(0);
  const [eyesClosedMs, setEyesClosedMs] = useState(0);
  const [isDrowsy, setIsDrowsy] = useState(false);
  const [drowsyAlarmed, setDrowsyAlarmed] = useState(false);
  const [headDown, setHeadDown] = useState(false);
  const [headDownMs, setHeadDownMs] = useState(0);
  const [drowsinessSource, setDrowsinessSource] = useState<"eyes" | "head" | null>(null);
  const [fcwTriggered, setFcwTriggered] = useState(false);
  const [fcwTelemetry, setFcwTelemetry] = useState<FcwTelemetry>(() =>
    assessFcwTelemetry(
      {
        distanceM: 48,
        speedKmh: 58,
        boxHeightPct: simulatedBoxHeight(48),
        growthRate: 0,
        latencyMs: 12,
        cameraStatus: "off",
        source: "simulation",
      },
      DEMO_WEATHER_PRESETS[0]
    )
  );
  const [distraction, setDistraction] = useState(false);
  const [gazeAwayMs, setGazeAwayMs] = useState(0);
  const [distractionAlarmed, setDistractionAlarmed] = useState(false);
  const [gForce, setGForce] = useState(0);
  const [gHistory, setGHistory] = useState<number[]>(Array(60).fill(0));
  const [gForcePeak, setGForcePeak] = useState(0);
  const [motionPermission, setMotionPermission] = useState<MotionPermissionState>(initialMotionPermission);
  const [sosSeconds, setSosSeconds] = useState(SOS_SECONDS);
  const [sosDispatched, setSosDispatched] = useState(false);
  const [sosQrActive, setSosQrActive] = useState(false);
  const [sosVoiceStatus, setSosVoiceStatus] = useState<SosVoiceStatus>("idle");
  const [sosVoiceSupported, setSosVoiceSupported] = useState(() => typeof window !== "undefined" && Boolean((window as SpeechRecognitionWindow).SpeechRecognition || (window as SpeechRecognitionWindow).webkitSpeechRecognition));
  const [sosVoiceTranscript, setSosVoiceTranscript] = useState("");
  const [sosVoiceError, setSosVoiceError] = useState("");
  const [sosVoiceRetryNonce, setSosVoiceRetryNonce] = useState(0);
  const [alertLog, setAlertLog] = useState<AlertLogEntry[]>([]);
  const [sensorPing, setSensorPing] = useState(false);
  const [evidenceVault, setEvidenceVault] = useState<EvidenceVaultTelemetry>({
    status: "standby",
    framesBuffered: 0,
    retainedFrames: 0,
    retentionSeconds: EVIDENCE_RETENTION_MS / 1000,
    incidentAt: null,
    incidentG: null,
    source: "none",
    location: null,
    plateStatus: "not-run",
    dispatchStatus: "local-only",
  });
  // Mirrors the Android companion state machine. The static cockpit keeps the
  // browser simulation explicit and never claims to operate system DND itself.
  const [passiveDrive, setPassiveDrive] = useState<PassiveDriveTelemetry>({
    enabled: true,
    state: "armed",
    speedKmh: 0,
    speedSource: "gps",
    dndStatus: "off",
    lastEvent: "Smart DND standby — monitoring browser GPS speed",
    criticalOverride: false,
    overrideCaller: null,
    overrideModal: false,
    autoTestStatus: "idle",
    browserSimulated: true,
  });

  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const gForceTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const postArmTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logId = useRef(0);
  const simInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const blackspotAlertRef = useRef<BlackspotAlertLevel>("clear");
  const blackspotSpeechTimerRef = useRef<number | null>(null);
  const passiveDriveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const passiveStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const passiveDemoTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const passiveCallHistoryRef = useRef<Record<string, number[]>>({});
  const passiveDriveRef = useRef(passiveDrive);
  const passiveDndStatusRef = useRef<PassiveDriveTelemetry["dndStatus"]>(passiveDrive.dndStatus);
  const weatherOverrideTimerRef = useRef<number | null>(null);
  const fcwRiskRef = useRef<FcwRisk>("safe");
  const eyeClosureStartedAtRef = useRef<number | null>(null);
  const headDownStartedAtRef = useRef<number | null>(null);
  const eyeClosureActiveRef = useRef(false);
  const headDownActiveRef = useRef(false);
  const drowsinessAlarmRef = useRef(false);
  const weatherAnnouncementRef = useRef<WeatherCondition>("clear");
  const crashLatchRef = useRef(false);
  const lastMotionSampleAtRef = useRef(0);
  const lastModeMotionRef = useRef<ModeMotion>("unknown");
  const sosRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const sosRecognitionRestartRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const evidenceFramesRef = useRef<Array<{ capturedAt: number; dataUrl: string }>>([]);

  const weather = weatherMode === "auto" && autoWeather ? autoWeather : DEMO_WEATHER_PRESETS[weatherIdx];
  const weatherAdaptation = useMemo(() => weatherAdaptationFor(weather.condition), [weather.condition]);

  /* Recalculate the FCW envelope whenever road weather changes. Wet or low-
     visibility conditions shift TTC and bounding-box thresholds 25% earlier. */
  useEffect(() => {
    setFcwTelemetry((current) => assessFcwTelemetry(current, weather));
  }, [weather]);

  useEffect(() => {
    setVoiceLanguage(language);
    window.localStorage.setItem("kavach-language", language);
  }, [language]);

  const addLog = useCallback((phase: Phase, message: string, severity: AlertLogEntry["severity"]) => {
    const t = new Date();
    const time = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}:${String(t.getSeconds()).padStart(2, "0")}`;
    setAlertLog((prev) =>
      [{ id: ++logId.current, time, phase, message, severity }, ...prev].slice(0, 20)
    );
  }, []);

  useEffect(() => {
    passiveDriveRef.current = passiveDrive;
  }, [passiveDrive]);

  /* GPS can emit several samples per second. Only record the actual automatic
     DND boundary crossings, not every sample above or below the threshold. */
  useEffect(() => {
    const previous = passiveDndStatusRef.current;
    const next = passiveDrive.dndStatus;
    if (previous === next) return;
    passiveDndStatusRef.current = next;
    if (next === "requested") {
      playToggleClick();
      addLog("pre", `Smart DND auto-engaged at ${passiveDrive.speedKmh} km/h — browser simulation active`, "info");
    } else {
      addLog("pre", `Smart DND auto-released at ${passiveDrive.speedKmh} km/h — below ${PASSIVE_DND_SPEED_KMH} km/h`, "info");
    }
  }, [addLog, passiveDrive.dndStatus, passiveDrive.speedKmh]);

  /* Browser sensor capabilities vary. Only delivered signals participate in
     automation; unavailable channels remain visible in the diagnostic HUD. */
  useEffect(() => {
    const onProximity = (event: Event) => {
      const sample = event as ProximityEventLike;
      const near = typeof sample.near === "boolean" ? sample.near : typeof sample.value === "number" && sample.value < Math.max(1, (sample.max ?? 5) * 0.35);
      setModeTelemetry((current) => current.diagnostic === "auto" ? { ...current, proximity: near ? "near" : "far" } : current);
    };
    window.addEventListener("userproximity", onProximity);
    window.addEventListener("deviceproximity", onProximity);
    const getBattery = (navigator as BatteryNavigator).getBattery;
    let manager: BatteryManagerLike | null = null;
    const updateBattery = () => { if (manager) setModeTelemetry((current) => ({ ...current, batteryPercent: Math.round(manager!.level * 100), battery: manager!.level <= 0.2 ? "low" : "normal" })); };
    if (getBattery) void getBattery.call(navigator).then((next) => { manager = next; updateBattery(); next.addEventListener("levelchange", updateBattery); next.addEventListener("chargingchange", updateBattery); }).catch(() => undefined);
    const AmbientLightSensor = (window as AmbientLightWindow).AmbientLightSensor;
    let ambient: AmbientLightSensorLike | null = null;
    const updateLight = () => { const illuminance = ambient?.illuminance; if (typeof illuminance === "number") setModeTelemetry((current) => current.diagnostic === "auto" ? { ...current, light: illuminance < 25 ? "dim" : "bright" } : current); };
    if (AmbientLightSensor) {
      try { ambient = new AmbientLightSensor(); ambient.addEventListener("reading", updateLight); ambient.start(); } catch { ambient = null; }
    }
    return () => { window.removeEventListener("userproximity", onProximity); window.removeEventListener("deviceproximity", onProximity); if (manager) { manager.removeEventListener("levelchange", updateBattery); manager.removeEventListener("chargingchange", updateBattery); } if (ambient) { ambient.removeEventListener("reading", updateLight); ambient.stop(); } };
  }, []);

  const setDriverCameraState = useCallback((cameraState: AutoModeTelemetry["cameraState"]) => {
    setModeTelemetry((current) => current.cameraState === cameraState ? current : { ...current, cameraState });
  }, []);

  const setModeDiagnostic = useCallback((diagnostic: ModeDiagnostic) => {
    setModeTelemetry((current) => ({ ...current, diagnostic, proximity: diagnostic === "pocket" ? "near" : diagnostic === "dashboard" ? "far" : current.proximity, light: diagnostic === "pocket" ? "dim" : diagnostic === "dashboard" ? "bright" : current.light }));
    addLog("pre", diagnostic === "auto" ? "Mode diagnostics returned to live browser signals" : `Mode diagnostic active — ${diagnostic.toUpperCase()} context`, "info");
    playToggleClick();
  }, [addLog]);

  useEffect(() => {
    const cameraReady = modeTelemetry.cameraState === "streaming";
    const driving = passiveDrive.speedKmh >= 8 || modeTelemetry.motion === "moving";
    const pocket = modeTelemetry.diagnostic === "pocket" || (modeTelemetry.diagnostic === "auto" && modeTelemetry.proximity === "near");
    const dashboard = modeTelemetry.diagnostic === "dashboard";
    const shouldActivate = phase === "pre" && !pocket && (dashboard || (cameraReady && driving));
    const reason: AutoModeTelemetry["reason"] = pocket ? "pocket" : dashboard ? "dashboard" : shouldActivate ? "driving" : "standby";
    setModeTelemetry((current) => current.reason === reason ? current : { ...current, reason });
    setMode((current) => current === (shouldActivate ? "active" : "passive") ? current : (shouldActivate ? "active" : "passive"));
  }, [modeTelemetry.cameraState, modeTelemetry.diagnostic, modeTelemetry.motion, modeTelemetry.proximity, passiveDrive.speedKmh, phase]);

  const recordEvidenceFrame = useCallback((dataUrl: string) => {
    if (!dataUrl || phase !== "pre" || mode !== "active") return;
    const now = Date.now();
    const nextFrames = [...evidenceFramesRef.current, { capturedAt: now, dataUrl }]
      .filter((frame) => now - frame.capturedAt <= EVIDENCE_RETENTION_MS)
      .slice(-EVIDENCE_MAX_FRAMES);
    evidenceFramesRef.current = nextFrames;
    setEvidenceVault((current) => current.status === "preserved" ? current : {
      ...current,
      status: "buffering",
      framesBuffered: nextFrames.length,
      retainedFrames: 0,
      source: "road-camera",
      plateStatus: "not-run",
    });
  }, [mode, phase]);

  const wipeEvidenceVault = useCallback((reason: "cancelled" | "manual" = "manual") => {
    const hadEvidence = evidenceFramesRef.current.length > 0;
    evidenceFramesRef.current = [];
    setEvidenceVault((current) => ({
      ...current,
      status: "wiped",
      framesBuffered: 0,
      retainedFrames: 0,
      incidentAt: null,
      incidentG: null,
      source: "none",
      location: null,
      plateStatus: "not-run",
    }));
    if (hadEvidence) addLog("post", reason === "cancelled" ? "Evidence Vault cancelled and volatile frames wiped" : "Evidence Vault manually wiped", "info");
  }, [addLog]);

  /* Shared crash handoff keeps sensor and desktop-demo triggers aligned with
     the same alarm, 15-second SOS arming, and duplicate-event protection. */
  const triggerCrash = useCallback((measuredG?: number, source: "sensor" | "simulator" = "simulator") => {
    if (phase !== "pre" || crashLatchRef.current) return;
    crashLatchRef.current = true;
    const initialSpike = Math.max(CRASH_G_THRESHOLD + 0.2, measuredG ?? 4.2 + Math.random() * 2.6);
    playCrashAlarm();
    addLog("mid", `${t(language, "logCrash")} · ${initialSpike.toFixed(2)}G ${source === "sensor" ? "DEVICE" : "SIM"}`, "critical");
    const burst = (spike: number) => {
      setGForce(spike);
      setGForcePeak((current) => Math.max(current, spike));
      setGHistory((prev) => [...prev.slice(1), spike]);
      playSensorPing();
      setSensorPing(true);
      window.setTimeout(() => setSensorPing(false), 120);
      gForceTimeout.current = setTimeout(() => setGForce(0.9), 900);
    };
    burst(initialSpike);
    window.setTimeout(() => burst(Math.max(CRASH_G_THRESHOLD + 0.1, initialSpike * 0.86)), 180);
    const incidentAt = Date.now();
    const recentFrames = evidenceFramesRef.current.filter((frame) => incidentAt - frame.capturedAt <= EVIDENCE_RETENTION_MS);
    evidenceFramesRef.current = recentFrames;
    setEvidenceVault({
      status: recentFrames.length ? "preserved" : "unavailable",
      framesBuffered: 0,
      retainedFrames: recentFrames.length,
      retentionSeconds: EVIDENCE_RETENTION_MS / 1000,
      incidentAt,
      incidentG: initialSpike,
      source: recentFrames.length ? "road-camera" : "none",
      location: `${geo.lat.toFixed(5)}, ${geo.lng.toFixed(5)}`,
      plateStatus: "prototype",
      dispatchStatus: "local-only",
    });
    addLog("mid", recentFrames.length ? `Evidence Vault sealed: ${recentFrames.length} volatile road frames preserved locally` : "Evidence Vault unavailable: no live road frames to preserve", recentFrames.length ? "info" : "warn");
    setPhase("mid");
    if (postArmTimeout.current) clearTimeout(postArmTimeout.current);
    postArmTimeout.current = setTimeout(() => {
      postArmTimeout.current = null;
      addLog("post", t(language, "logSosArmed"), "critical");
      setPhase("post");
      setSosSeconds(SOS_SECONDS);
      setSosDispatched(false);
    }, 1600);
  }, [addLog, geo.lat, geo.lng, language, phase]);

  /* Weather changes must be announced once, without repeating a stale cue on
     GPS refreshes that report the same condition. */
  useEffect(() => {
    if (weatherAnnouncementRef.current === weather.condition) return;
    weatherAnnouncementRef.current = weather.condition;
    const safe = safeSpeedFor(weather, language);
    const weatherName = weatherLabel(language, weather.condition);
    const spokenGuidance = t(language, "weatherVoiceGuidance", {
      weather: weatherName,
      visibility: weather.visibility,
      speed: safe.speed,
      advisory: safe.advisory,
    });
    addLog("pre", t(language, "logWeather", { weather: weatherName, risk: weather.risk.toUpperCase() }), "warn");
    playFCWChirp();
    window.setTimeout(() => playWeatherGuidance(spokenGuidance, language), 180);
  }, [addLog, language, weather]);

  /* One alert per FCW risk transition. Caution is a short chirp; critical
     invokes the rapid brake-warning pattern and existing hands-free voice cue. */
  useEffect(() => {
    const previous = fcwRiskRef.current;
    const next = fcwTelemetry.risk;
    fcwRiskRef.current = next;
    setFcwTriggered(next === "critical");
    if (phase !== "pre" || next === previous || next === "safe") return;
    if (next === "critical") {
      playFCWEmergency();
      window.setTimeout(() => playVoiceAlert("fcw"), 110);
      addLog("pre", t(language, "logFcw"), "critical");
    } else {
      playFCWChirp();
      addLog("pre", "FCW caution — following distance closing", "warn");
    }
  }, [addLog, fcwTelemetry.risk, language, phase]);

  /* ---------- Acquire a live GPS watch, fall back gracefully ---------- */
  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setWeatherSyncStatus("unsupported");
      return;
    }
    const options = { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 };
    const commitPosition = (pos: GeolocationPosition) => {
      setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude, acquired: true });
      const speedMps = pos.coords.speed;
      const speedKmh = typeof speedMps === "number" && Number.isFinite(speedMps) ? Math.max(0, Math.round(speedMps * 3.6)) : 0;
      setBlackspotSpeedKmh(speedKmh);
      setPassiveDrive((current) => current.speedSource === "diagnostic" ? current : passiveTelemetryForSpeed(current, speedKmh, "gps"));
    };
    const fallback = () => {
      /* Mock fallback coordinates remain only for existing pitch geofences. */
      setGeo((g) => ({ ...g, acquired: false }));
      setWeatherSyncStatus("blocked");
    };
    navigator.geolocation.getCurrentPosition(commitPosition, fallback, options);
    const watchId = navigator.geolocation.watchPosition(commitPosition, fallback, options);
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  /* Auto mode refreshes current weather after GPS consent, then periodically
     while the cockpit is open. Network or permission failure leaves the last
     safe weather profile intact and exposes a non-blocking status to the UI. */
  useEffect(() => {
    if (weatherMode !== "auto" || !geo.acquired) return;
    let cancelled = false;
    const controller = new AbortController();
    const syncWeather = async () => {
      setWeatherSyncStatus("syncing");
      setWeatherSyncError("");
      try {
        const endpoint = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(geo.lat)}&longitude=${encodeURIComponent(geo.lng)}&current_weather=true`;
        const response = await fetch(endpoint, { signal: controller.signal });
        if (!response.ok) throw new Error(`Weather source unavailable (${response.status})`);
        const payload = await response.json() as { current_weather?: { weathercode?: number; temperature?: number } };
        const code = payload.current_weather?.weathercode;
        const temperature = payload.current_weather?.temperature;
        if (typeof code !== "number" || typeof temperature !== "number") throw new Error("Weather source returned no current observation");
        if (cancelled) return;
        setAutoWeather(weatherStateFromOpenMeteo(code, temperature));
        setWeatherLocation(`${geo.lat.toFixed(3)}°, ${geo.lng.toFixed(3)}°`);
        setWeatherLastSyncedAt(Date.now());
        setWeatherSyncStatus("synced");
      } catch (error) {
        if (controller.signal.aborted || cancelled) return;
        setWeatherSyncStatus("error");
        setWeatherSyncError(error instanceof Error ? error.message : "Weather source unavailable");
      }
    };
    void syncWeather();
    const refresh = window.setInterval(syncWeather, 300_000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [geo.acquired, geo.lat, geo.lng, weatherMode, weatherRefreshNonce]);

  const blackspotPosition = useMemo(() => {
    if (!blackspotSimulation.active) return { lat: geo.lat, lng: geo.lng };
    const selected = BLACKSPOTS.find((spot) => spot.id === blackspotSimulation.spotId) ?? BLACKSPOTS[0];
    return positionForSimulatedDistance(selected, blackspotSimulation.distanceM);
  }, [blackspotSimulation, geo.lat, geo.lng]);

  const blackspotAssessment = useMemo(
    () => assessBlackspots(blackspotPosition, weatherAdaptation.blackspotWarningRadiusM, weatherAdaptation.blackspotCriticalRadiusM),
    [blackspotPosition, weatherAdaptation.blackspotCriticalRadiusM, weatherAdaptation.blackspotWarningRadiusM]
  );
  const blackspotTracking = blackspotSimulation.active || geo.acquired;

  /* ---------- Blackspot alert transition — one voice per fence stage ----------
   * Re-entry is permitted after a clear state. A critical stage cancels a queued
   * caution voice and waits for its distinct siren to finish before speaking. */
  useEffect(() => {
    const level: BlackspotAlertLevel = blackspotTracking ? blackspotAssessment.level : "clear";
    const previous = blackspotAlertRef.current;
    if (previous === level) return;
    blackspotAlertRef.current = level;
    if (blackspotSpeechTimerRef.current) window.clearTimeout(blackspotSpeechTimerRef.current);
    blackspotSpeechTimerRef.current = null;

    if (level === "clear") {
      stopBlackspotGuidance();
      if (previous !== "clear" && blackspotTracking) addLog("pre", t(language, "logBlackspotClear"), "info");
      return;
    }

    const distance = formatBlackspotDistance(blackspotAssessment.distanceM);
    const speed = Math.round(blackspotSpeedKmh);
    if (level === "critical") {
      playBlackspotSiren();
      addLog("pre", t(language, "logBlackspotCritical", { hazard: blackspotAssessment.spot.hazard, distance }), "critical");
      blackspotSpeechTimerRef.current = window.setTimeout(() => {
        playBlackspotGuidance(t(language, "blackspotVoiceCritical", { distance, speed }), language);
      }, 1560);
    } else {
      playBlackspotWarning();
      addLog("pre", t(language, "logBlackspotWarning", { hazard: blackspotAssessment.spot.hazard, distance }), "warn");
      blackspotSpeechTimerRef.current = window.setTimeout(() => {
        playBlackspotGuidance(t(language, "blackspotVoiceWarning", { distance, speed }), language);
      }, 460);
    }
  }, [addLog, blackspotAssessment, blackspotSpeedKmh, blackspotTracking, language]);

  useEffect(() => () => {
    if (blackspotSpeechTimerRef.current) window.clearTimeout(blackspotSpeechTimerRef.current);
  }, []);

  /* Passive Drive state changes directly at the 20 km/h policy boundary. The
     timers below belong only to the isolated hands-free diagnostic sequence. */
  useEffect(() => () => {
    if (passiveDriveTimerRef.current) window.clearTimeout(passiveDriveTimerRef.current);
    if (passiveStopTimerRef.current) window.clearTimeout(passiveStopTimerRef.current);
    passiveDemoTimersRef.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

  /* DeviceMotion samples total acceleration including gravity. Safari/iOS
     begins only after the explicit permission action; other supported browsers
     monitor automatically. */
  useEffect(() => {
    if (motionPermission !== "active") return;
    const onDeviceMotion = (event: DeviceMotionEvent) => {
      const acceleration = event.accelerationIncludingGravity;
      if (!acceleration) return;
      const x = acceleration.x ?? 0;
      const y = acceleration.y ?? 0;
      const z = acceleration.z ?? 0;
      const nextG = Math.sqrt(x * x + y * y + z * z) / 9.80665;
      const nextModeMotion: ModeMotion = Math.abs(nextG - 1) > 0.12 ? "moving" : "still";
      if (lastModeMotionRef.current !== nextModeMotion) {
        lastModeMotionRef.current = nextModeMotion;
        setModeTelemetry((current) => current.diagnostic === "auto" ? { ...current, motion: nextModeMotion } : current);
      }
      if (nextG >= CRASH_G_THRESHOLD) triggerCrash(nextG, "sensor");
      const now = performance.now();
      if (now - lastMotionSampleAtRef.current < 90) return;
      lastMotionSampleAtRef.current = now;
      setGForce(nextG);
      setGForcePeak((current) => Math.max(current, nextG));
      setGHistory((prev) => [...prev.slice(1), nextG]);
    };
    window.addEventListener("devicemotion", onDeviceMotion);
    return () => window.removeEventListener("devicemotion", onDeviceMotion);
  }, [motionPermission, triggerCrash]);

  /* Desktop fallback keeps the cockpit legible when DeviceMotion is absent. */
  useEffect(() => {
    if (motionPermission === "active" || mode !== "active" || phase !== "pre") {
      setGForce(0.02);
      setGHistory(Array(60).fill(0.02));
      return;
    }
    const interval = setInterval(() => {
      const v = Math.max(0, 0.04 + (Math.random() - 0.5) * 0.12);
      setGForce(v);
      setGHistory((prev) => [...prev.slice(1), v]);
    }, 250);
    simInterval.current = interval;
    return () => clearInterval(interval);
  }, [mode, motionPermission, phase]);

  /* ---------- SOS dispatch logic (stable, referenced by countdown) ---------- */
  const doDispatch = useCallback(
    (auto: boolean) => {
      setSosDispatched((prev) => {
        if (prev) return prev;
        setSosDispatched(true);
        if (auto) {
          /* Driver unconscious — siren so bystanders hear, and surface the
             emergency medical QR for immediate scanning by a Good Samaritan. */
          playCrashAlarm();
          window.setTimeout(() => playVoiceAlert("emergency"), 650);
          setSosQrActive(true);
        } else {
          playDispatchChime();
          window.setTimeout(() => playVoiceAlert("emergency"), 220);
        }
        if (countdownRef.current) clearInterval(countdownRef.current);
        countdownRef.current = null;
        addLog(
          "post",
          `SMS dispatched${auto ? " (auto)" : ""}: location ${
            `https://www.google.com/maps?q=${geo.lat.toFixed(5)},${geo.lng.toFixed(5)}`
          }`,
          "critical"
        );
        return true;
      });
    },
    [geo, addLog]
  );

  const cancelSos = useCallback((source: "manual" | "voice" | "simulation") => {
    if (phase !== "post" || sosDispatched) return;
    playOkChime();
    if (countdownRef.current) clearInterval(countdownRef.current);
    countdownRef.current = null;
    if (postArmTimeout.current) clearTimeout(postArmTimeout.current);
    postArmTimeout.current = null;
    if (source !== "manual") {
      setSosVoiceStatus("cancelled");
      addLog("post", source === "voice" ? t(language, "logSosVoiceCancelled") : t(language, "logSosVoiceSimulated"), "info");
    } else {
      addLog("post", '"I\'m Okay" override — SOS cancelled', "info");
    }
    setPhase("pre");
    setSosDispatched(false);
    setSosSeconds(SOS_SECONDS);
    setSosQrActive(false);
    crashLatchRef.current = false;
    wipeEvidenceVault("cancelled");
  }, [addLog, language, phase, sosDispatched, wipeEvidenceVault]);

  /* Start recognition as soon as the post-crash countdown is visible. The
   * listener retries after benign no-speech endings, but microphone denial and
   * unsupported browsers leave the manual override intact and clearly visible. */
  useEffect(() => {
    if (phase !== "post" || sosDispatched) {
      if (sosRecognitionRestartRef.current) clearTimeout(sosRecognitionRestartRef.current);
      sosRecognitionRestartRef.current = null;
      sosRecognitionRef.current?.abort();
      sosRecognitionRef.current = null;
      return;
    }
    const recognitionHost = window as SpeechRecognitionWindow;
    const Recognition = recognitionHost.SpeechRecognition || recognitionHost.webkitSpeechRecognition;
    if (!Recognition) {
      setSosVoiceSupported(false);
      setSosVoiceStatus("unsupported");
      setSosVoiceError(t(language, "sosVoiceUnsupported"));
      return;
    }
    setSosVoiceSupported(true);
    setSosVoiceStatus("listening");
    setSosVoiceError("");
    setSosVoiceTranscript("");
    let active = true;
    let cancelled = false;
    let fatal = false;
    const recognition = new Recognition();
    sosRecognitionRef.current = recognition;
    recognition.continuous = true;
    recognition.interimResults = true;
    /* A forced abort drops an in-progress final transcript in Chromium. Keep one
     * uninterrupted listening session in the dashboard language; English mode
     * therefore remains continuously ready for “I am okay” until SOS ends. */
    recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
    const begin = () => {
      if (!active || cancelled) return;
      try {
        recognition.start();
        setSosVoiceStatus("listening");
      } catch {
        setSosVoiceStatus("error");
        setSosVoiceError(t(language, "sosVoiceStartError"));
      }
    };
    recognition.onresult = (event) => {
      let latest = "";
      let finalMatch = false;
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result[0]?.transcript ?? "";
        latest = text || latest;
        if (result.isFinal && sosCancellationMatches(text)) finalMatch = true;
      }
      if (latest) setSosVoiceTranscript(latest.trim());
      if (!finalMatch || cancelled) return;
      cancelled = true;
      setSosVoiceStatus("processing");
      recognition.abort();
      cancelSos("voice");
    };
    recognition.onerror = (event) => {
      if (!active || cancelled) return;
      fatal = event.error === "not-allowed" || event.error === "service-not-allowed" || event.error === "audio-capture";
      if (fatal) {
        setSosVoiceStatus("error");
        setSosVoiceError(t(language, "sosVoicePermissionDenied"));
      }
    };
    recognition.onend = () => {
      if (!active || cancelled || fatal) return;
      sosRecognitionRestartRef.current = setTimeout(begin, 260);
    };
    begin();
    return () => {
      active = false;
      if (sosRecognitionRestartRef.current) clearTimeout(sosRecognitionRestartRef.current);
      sosRecognitionRestartRef.current = null;
      recognition.abort();
      if (sosRecognitionRef.current === recognition) sosRecognitionRef.current = null;
    };
  }, [cancelSos, language, phase, sosDispatched, sosVoiceRetryNonce]);

  /* ---------- SOS countdown ---------- */
  useEffect(() => {
    if (phase !== "post" || sosDispatched) {
      if (countdownRef.current) clearInterval(countdownRef.current);
      countdownRef.current = null;
      return;
    }
    if (sosSeconds <= 0) {
      // countdown just hit zero — dispatch immediately (avoid re-arming)
      addLog("post", "Countdown expired — SOS dispatched automatically", "critical");
      doDispatch(true);
      return;
    }
    countdownRef.current = setInterval(() => {
      setSosSeconds((s) => {
        if (s <= 1) return 0;
        const next = s - 1;
        if (next <= 3) playSOSFinal();
        else playSOSTick(next <= 3);
        return next;
      });
    }, 1000);
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
      countdownRef.current = null;
    };
  }, [phase, sosDispatched, sosSeconds, doDispatch, addLog]);

  /* ---------- Actions ---------- */
  const toggleSound = useCallback(() => {
    setSoundOn((v) => {
      const next = !v;
      setSoundEnabled(next);
      if (next) {
        primeVoiceAlerts();
        playToggleClick();
      }
      return next;
    });
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage((current) => (current === "en" ? "hi" : "en"));
  }, []);

  const switchMode = useCallback(() => {
    setMode((m) => {
      const next = m === "passive" ? "active" : "passive";
      playToggleClick();
      addLog("pre", `Monitoring set to ${next.toUpperCase()} mode`, "info");
      return next;
    });
  }, [addLog]);

  const requestMotionPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) {
      setMotionPermission("unsupported");
      return;
    }
    const MotionEvent = window.DeviceMotionEvent as MotionPermissionCapableEvent;
    if (typeof MotionEvent.requestPermission !== "function") {
      setMotionPermission("active");
      return;
    }
    setMotionPermission("requesting");
    try {
      const result = await MotionEvent.requestPermission();
      setMotionPermission(result === "granted" ? "active" : "blocked");
    } catch {
      setMotionPermission("blocked");
    }
  }, []);

  const cycleWeather = useCallback(() => {
    setWeatherIdx((i) => {
      const next = (i + 1) % DEMO_WEATHER_PRESETS.length;
      return next;
    });
    setWeatherMode("manual");
    setWeatherOverrideAt(Date.now());
  }, []);

  const useAutoWeather = useCallback(() => {
    setWeatherMode("auto");
    setWeatherOverrideAt(null);
  }, []);

  const useManualWeather = useCallback(() => {
    setWeatherMode("manual");
  }, []);

  const selectManualWeather = useCallback((condition: WeatherCondition) => {
    const index = DEMO_WEATHER_PRESETS.findIndex((preset) => preset.condition === condition);
    if (index < 0) return;
    setWeatherMode("manual");
    setWeatherIdx(index);
    setWeatherOverrideAt(Date.now());
    if (weatherOverrideTimerRef.current) window.clearTimeout(weatherOverrideTimerRef.current);
    weatherOverrideTimerRef.current = window.setTimeout(() => setWeatherOverrideAt(null), 4500);
    const profile = weatherAdaptationFor(condition);
    addLog("pre", `Weather override applied — ${profile.profile.toUpperCase()} safety profile active`, "warn");
    toast.message(t(language, "weatherOverrideApplied", { profile: profile.profile.replace("-", " ").toUpperCase() }));
  }, [addLog, language]);

  const refreshLiveWeather = useCallback(() => {
    if (weatherMode !== "auto") return;
    setWeatherLastSyncedAt(null);
    setWeatherRefreshNonce((current) => current + 1);
  }, [weatherMode]);

  const selectBlackspotSimulation = useCallback((spotId: string) => {
    setBlackspotSimulation((current) => ({ ...current, active: true, spotId }));
  }, []);

  const setBlackspotSimulationDistance = useCallback((distanceM: number) => {
    setBlackspotSimulation((current) => ({ ...current, active: true, distanceM }));
  }, []);

  const setBlackspotSimulationSpeed = useCallback((speedKmh: number) => {
    setBlackspotSimulation((current) => ({ ...current, active: true }));
    setBlackspotSpeedKmh(Math.max(0, Math.round(speedKmh)));
  }, []);

  const useLiveBlackspotGps = useCallback(() => {
    setBlackspotSimulation((current) => ({ ...current, active: false }));
  }, []);

  const togglePassiveDrive = useCallback(() => {
    setPassiveDrive((current) => {
      const next: PassiveDriveTelemetry = current.enabled
        ? { ...current, enabled: false, state: "off", speedKmh: 0, dndStatus: "off", criticalOverride: false, overrideCaller: null, overrideModal: false, lastEvent: "Smart DND simulator disarmed — browser phone controls remain untouched" }
        : { ...current, enabled: true, state: "armed", speedKmh: 0, speedSource: "gps", dndStatus: "off", criticalOverride: false, overrideCaller: null, overrideModal: false, lastEvent: "Smart DND armed — monitoring consented browser GPS speed" };
      playToggleClick();
      addLog("pre", next.lastEvent, "info");
      return next;
    });
  }, [addLog]);

  const setPassiveDriveSpeed = useCallback((speedKmh: number) => {
    setPassiveDrive((current) => ({ ...passiveTelemetryForSpeed(current, speedKmh, "pitch"), lastEvent: `Pitch speed override set to ${Math.round(speedKmh)} km/h` }));
  }, []);

  const simulatePassiveDrive = useCallback(() => {
    setPassiveDrive((current) => {
      if (!current.enabled) return current;
      addLog("pre", "Pitch simulation: speed crossed Smart DND threshold", "info");
      return { ...passiveTelemetryForSpeed(current, 42, "pitch"), lastEvent: "SMART DND ACTIVE — simulated browser DND at 42 km/h" };
    });
  }, [addLog]);

  const simulatePassiveStop = useCallback(() => {
    setPassiveDrive((current) => {
      if (!current.enabled) return current;
      addLog("pre", "Pitch simulation: speed returned below Smart DND threshold", "info");
      return { ...passiveTelemetryForSpeed(current, 0, "pitch"), lastEvent: "DND STANDBY — resource budget restored" };
    });
  }, [addLog]);

  const simulatePassiveCall = useCallback(() => {
    const caller = "Emergency Contact";
    const current = passiveDriveRef.current;
    if (!current.enabled) return;
    if (current.dndStatus !== "requested") {
      addLog("pre", "Incoming call delivered — Smart DND standby", "warn");
      setPassiveDrive((value) => ({ ...value, lastEvent: "Incoming call delivered — Smart DND standby" }));
      return;
    }
    const now = Date.now();
    const history = (passiveCallHistoryRef.current[caller] ?? []).filter((at) => now - at <= PASSIVE_CALL_WINDOW_MS);
    history.push(now);
    passiveCallHistoryRef.current[caller] = history;
    if (history.length >= 2) {
      playSOSFinal();
      addLog("pre", `Urgent call override — ${caller} called twice within 2 minutes`, "critical");
      setPassiveDrive((value) => ({ ...value, criticalOverride: true, overrideCaller: caller, overrideModal: true, lastEvent: `URGENT OVERRIDE · ${caller} second call permitted` }));
      if (passiveStopTimerRef.current) clearTimeout(passiveStopTimerRef.current);
      passiveStopTimerRef.current = setTimeout(() => setPassiveDrive((value) => ({ ...value, overrideModal: false })), 8000);
      return;
    }
    addLog("pre", `Smart DND: first call from ${caller} silenced`, "info");
    setPassiveDrive((value) => ({ ...value, lastEvent: `FIRST CALL SILENCED · ${caller} · monitoring 120s override window` }));
  }, [addLog]);

  const simulatePassiveText = useCallback(() => {
    setPassiveDrive((current) => {
      if (!current.enabled) return current;
      const muted = current.dndStatus === "requested";
      addLog("pre", muted ? "Smart DND: incoming text silenced; browser auto-reply logged" : "Incoming message received — Smart DND standby", muted ? "info" : "warn");
      return { ...current, lastEvent: muted ? `TEXT SILENCED · Auto-reply: “${PASSIVE_AUTO_REPLY}”` : "Message delivered — Smart DND standby" };
    });
  }, [addLog]);

  const simulateCriticalContact = useCallback(() => {
    simulatePassiveCall();
    window.setTimeout(simulatePassiveCall, 500);
  }, [simulatePassiveCall]);

  const runPassiveDriveAutoTest = useCallback(() => {
    passiveDemoTimersRef.current.forEach((timer) => clearTimeout(timer));
    passiveDemoTimersRef.current = [];
    passiveCallHistoryRef.current = {};
    setPassiveDrive((current) => ({ ...passiveTelemetryForSpeed({ ...current, enabled: true, autoTestStatus: "running", criticalOverride: false, overrideCaller: null, overrideModal: false }, 0, "diagnostic"), lastEvent: "AUTO TEST · waiting for simulated movement" }));
    addLog("pre", "Passive Drive auto-test armed — hands-free diagnostic started", "info");
    const schedule = (delay: number, task: () => void) => {
      passiveDemoTimersRef.current.push(setTimeout(task, delay));
    };
    schedule(700, () => setPassiveDrive((current) => ({ ...passiveTelemetryForSpeed(current, 36, "diagnostic"), lastEvent: "AUTO TEST · speed crossed 20 km/h — Smart DND active" })));
    schedule(1400, simulatePassiveText);
    schedule(2300, simulatePassiveCall);
    schedule(3700, simulatePassiveCall);
    schedule(5300, () => setPassiveDrive((current) => ({ ...current, autoTestStatus: "complete", lastEvent: "AUTO TEST COMPLETE · emergency override verified" })));
  }, [addLog, simulatePassiveCall, simulatePassiveText]);

  const setFcwDistance = useCallback((distanceM: number) => {
    setFcwTelemetry((current) =>
      assessFcwTelemetry(
        {
          ...current,
          distanceM,
          boxHeightPct: simulatedBoxHeight(distanceM),
          growthRate: 0,
          latencyMs: 12,
          source: "simulation",
        },
        weather
      )
    );
  }, [weather]);

  const setFcwSpeed = useCallback((speedKmh: number) => {
    setFcwTelemetry((current) => assessFcwTelemetry({ ...current, speedKmh, source: "simulation" }, weather));
  }, [weather]);

  const setFcwCameraStatus = useCallback((cameraStatus: FcwCameraStatus) => {
    setFcwTelemetry((current) => ({ ...current, cameraStatus }));
  }, []);

  const registerFcwObservation = useCallback((observation: { boxHeightPct: number; growthRate: number; latencyMs: number }) => {
    setFcwTelemetry((current) => {
      const distanceM = Math.round(Math.max(2, Math.min(100, 104 - observation.boxHeightPct * 1.32)));
      return assessFcwTelemetry(
        { ...current, ...observation, distanceM, cameraStatus: "live", source: "camera" },
        weather
      );
    });
  }, [weather]);

  const simulateFcwCutIn = useCallback(() => {
    setFcwTelemetry((current) =>
      assessFcwTelemetry(
        {
          ...current,
          distanceM: 7,
          speedKmh: Math.max(48, current.speedKmh),
          boxHeightPct: 58,
          growthRate: 0.42,
          latencyMs: 9,
          source: "simulation",
        },
        weather
      )
    );
  }, [weather]);

  const triggerFCW = useCallback(() => {
    simulateFcwCutIn();
  }, [simulateFcwCutIn]);

  const clearSosQr = useCallback(() => setSosQrActive(false), []);

  const overrideOkay = useCallback(() => {
    cancelSos("manual");
  }, [cancelSos]);

  const retrySosVoiceListening = useCallback(() => {
    if (phase !== "post" || sosDispatched) return;
    setSosVoiceError("");
    setSosVoiceStatus("idle");
    setSosVoiceRetryNonce((current) => current + 1);
  }, [phase, sosDispatched]);

  const simulateSosVoiceCancel = useCallback(() => {
    if (phase !== "post" || sosDispatched) return;
    setSosVoiceTranscript(language === "hi" ? "मैं ठीक हूँ" : "I am okay");
    cancelSos("simulation");
  }, [cancelSos, language, phase, sosDispatched]);

  const manualDispatch = useCallback(() => {
    doDispatch(false);
  }, [doDispatch]);

  /* ---------- Drowsiness state — driven by live webcam EAR detection ---------- */
  const startEyeClosure = useCallback(() => {
    if (mode !== "active") return;
    if (eyeClosureStartedAtRef.current === null) {
      eyeClosureStartedAtRef.current = performance.now();
      eyeClosureActiveRef.current = true;
      if (!headDownActiveRef.current) {
        drowsinessAlarmRef.current = false;
        setDrowsyAlarmed(false);
      }
      setEyesClosedMs(0);
    }
    setDrowsinessSource((source) => source ?? "eyes");
    setIsDrowsy(true);
  }, [mode]);

  /* The vision loop can report a gaze-away on every frame. This state is
     deliberately idempotent so one sustained 2.5-second timer is started. */
  const startDistraction = useCallback(() => {
    if (mode !== "active") return;
    setDistraction((alreadyAway) => {
      if (alreadyAway) return true;
      setDistractionAlarmed(false);
      setGazeAwayMs(0);
      return true;
    });
  }, [mode]);

  const stopDistraction = useCallback(() => {
    setDistraction(false);
    setDistractionAlarmed(false);
    setGazeAwayMs(0);
  }, []);

  const stopEyeClosure = useCallback(() => {
    eyeClosureStartedAtRef.current = null;
    eyeClosureActiveRef.current = false;
    if (!headDownActiveRef.current) {
      stopDrowsinessAlarm();
      drowsinessAlarmRef.current = false;
      setIsDrowsy(false);
      setDrowsyAlarmed(false);
      setDrowsinessSource(null);
    }
    setEyesClosedMs(0);
  }, []);

  const startHeadNod = useCallback(() => {
    if (mode !== "active") return;
    if (headDownStartedAtRef.current === null) {
      headDownStartedAtRef.current = performance.now();
      headDownActiveRef.current = true;
      if (!eyeClosureActiveRef.current) {
        drowsinessAlarmRef.current = false;
        setDrowsyAlarmed(false);
      }
      setHeadDownMs(0);
    }
    setDrowsinessSource("head");
    setHeadDown(true);
    setIsDrowsy(true);
  }, [mode]);

  const stopHeadNod = useCallback(() => {
    headDownStartedAtRef.current = null;
    headDownActiveRef.current = false;
    setHeadDown(false);
    setHeadDownMs(0);
    if (!eyeClosureActiveRef.current) {
      stopDrowsinessAlarm();
      drowsinessAlarmRef.current = false;
      setIsDrowsy(false);
      setDrowsyAlarmed(false);
      setDrowsinessSource(null);
    } else {
      setDrowsinessSource("eyes");
    }
  }, []);

  const triggerDrowsinessAlert = useCallback((source: "eyes" | "head") => {
    if (drowsinessAlarmRef.current) return;
    drowsinessAlarmRef.current = true;
    setDrowsyAlarmed(true);
    setDrowsinessSource(source);
    playDrowsinessAlarm();
    if (source === "head") {
      window.setTimeout(() => playHeadNodGuidance(t(language, "headNodGuidance"), language), 420);
      addLog("pre", t(language, "logHeadNod"), "critical");
    } else {
      window.setTimeout(() => playVoiceAlert("drowsiness"), 420);
      addLog("pre", "DROWSINESS ALERT — eyes closed > 2s", "critical");
    }
  }, [addLog, language]);

  /* Eyes-closed timer uses elapsed clock time; alarm fires after a continuous 2s. */
  useEffect(() => {
    if (!isDrowsy || mode !== "active" || phase !== "pre") return;
    const updateClosureDuration = () => {
      const startedAt = eyeClosureStartedAtRef.current;
      if (startedAt === null) return;
      const next = Math.round(performance.now() - startedAt);
      setEyesClosedMs(next);
      if (next >= 2000) triggerDrowsinessAlert("eyes");
    };
    updateClosureDuration();
    const timer = window.setInterval(updateClosureDuration, 50);
    return () => clearInterval(timer);
  }, [isDrowsy, mode, phase, triggerDrowsinessAlert]);

  /* Head-pose timer is independent of eyelid status so it remains a safeguard
     whenever tinted eyewear or a visor obscures EAR quality. */
  useEffect(() => {
    if (!headDown || mode !== "active" || phase !== "pre") return;
    const updateHeadDownDuration = () => {
      const startedAt = headDownStartedAtRef.current;
      if (startedAt === null) return;
      const next = Math.round(performance.now() - startedAt);
      setHeadDownMs(next);
      if (next >= 2000) triggerDrowsinessAlert("head");
    };
    updateHeadDownDuration();
    const timer = window.setInterval(updateHeadDownDuration, 50);
    return () => clearInterval(timer);
  }, [headDown, mode, phase, triggerDrowsinessAlert]);

  /* Eyes-on-road safety timer — alert only after gaze remains away for 2.5 s. */
  useEffect(() => {
    if (!distraction || mode !== "active" || phase !== "pre") return;
    const timer = setInterval(() => {
      setGazeAwayMs((ms) => {
        const next = ms + 250;
        if (next >= 2500 && !distractionAlarmed) {
          playFCWChirp();
          setDistractionAlarmed(true);
          addLog("pre", t(language, "logDistraction"), "warn");
        }
        return next;
      });
    }, 250);
    return () => clearInterval(timer);
  }, [addLog, distraction, distractionAlarmed, language, mode, phase]);

  const mapsUrl = `https://www.google.com/maps?q=${geo.lat.toFixed(5)},${geo.lng.toFixed(5)}`;

  return {
    phase,
    mode,
    modeTelemetry,
    soundOn,
    language,
    weather,
    weatherIdx,
    weatherMode,
    weatherAdaptation,
    weatherSyncStatus,
    weatherLocation,
    weatherLastSyncedAt,
    weatherSyncError,
    weatherOverrideAt,
    geo,
    blackspotPosition,
    blackspotAssessment,
    blackspotTracking,
    blackspotSimulation,
    blackspotSpeedKmh,
    mapsUrl,
    safeSpeed: safeSpeedFor(weather, language),
    eyesClosedMs,
    isDrowsy,
    drowsyAlarmed,
    headDown,
    headDownMs,
    drowsinessSource,
    distraction,
    gazeAwayMs,
    distractionAlarmed,
    fcwTriggered,
    fcwTelemetry,
    gForce,
    gHistory,
    gForcePeak,
    motionPermission,
    sosSeconds,
    sosDispatched,
    sosQrActive,
    sosVoiceStatus,
    sosVoiceSupported,
    sosVoiceTranscript,
    sosVoiceError,
    clearSosQr,
    alertLog,
    sensorPing,
    evidenceVault,
    passiveDrive,
    toggleSound,
    toggleLanguage,
    setDriverCameraState,
    setModeDiagnostic,
    requestMotionPermission,
    cycleWeather,
    useAutoWeather,
    useManualWeather,
    selectManualWeather,
    refreshLiveWeather,
    selectBlackspotSimulation,
    setBlackspotSimulationDistance,
    setBlackspotSimulationSpeed,
    useLiveBlackspotGps,
    togglePassiveDrive,
    setPassiveDriveSpeed,
    simulatePassiveDrive,
    simulatePassiveStop,
    simulatePassiveCall,
    simulatePassiveText,
    simulateCriticalContact,
    runPassiveDriveAutoTest,
    setFcwDistance,
    setFcwSpeed,
    setFcwCameraStatus,
    registerFcwObservation,
    recordEvidenceFrame,
    wipeEvidenceVault,
    simulateFcwCutIn,
    triggerFCW,
    triggerCrash,
    overrideOkay,
    retrySosVoiceListening,
    simulateSosVoiceCancel,
    manualDispatch,
    startEyeClosure,
    stopEyeClosure,
    startHeadNod,
    stopHeadNod,
    startDistraction,
    stopDistraction,
  };
}
