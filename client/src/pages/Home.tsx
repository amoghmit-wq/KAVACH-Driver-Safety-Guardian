/**
 * KAVACH — Main cockpit dashboard.
 * Style: Night Shift Automotive HUD Minimalism. The enrolled cockpit requests
 * the driver-facing camera on mount; driver vision remains an on-device,
 * hands-free safety channel with no demo or hold-to-trigger controls.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Gauge, Languages, Radio, Volume2, VolumeX } from "lucide-react";
import DriverCam, { type DriverCameraState } from "@/components/DriverCam";
import ForwardCollisionWarning from "@/components/ForwardCollisionWarning";
import GTrace from "@/components/GTrace";
import WeatherRisk from "@/components/WeatherRisk";
import SosCard from "@/components/SosCard";
import FleetMap from "@/components/FleetMap";
import AlertLog from "@/components/AlertLog";
import BlackspotDetection from "@/components/BlackspotDetection";
import PassiveDrive from "@/components/PassiveDrive";
import DriverEnrollment from "@/components/DriverEnrollment";
import WelcomeOverlay from "@/components/WelcomeOverlay";
import { EmergencyQrScreen } from "@/components/EmergencyQr";
import ModeSwitcher from "@/components/ModeSwitcher";
import EvidenceVault from "@/components/EvidenceVault";
import { useKavach } from "@/hooks/useKavach";
import { isMedicalIdComplete, loadMedicalId } from "@/lib/medicalId";
import { primeVoiceAlerts } from "@/lib/sounds";
import { t } from "@/lib/i18n";
import { speakWelcome } from "@/lib/welcomeSpeech";

const SHIELD_LOGO = "/manus-storage/kavach-shield-logo_c44e03a3.png";
const WELCOME_COMPLETED_KEY = "kavach.welcome.onboarding.completed";

export default function Home() {
  const k = useKavach();
  const [booted, setBooted] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [enrolled, setEnrolled] = useState(() => isMedicalIdComplete(loadMedicalId()));
  const [welcomeOpen, setWelcomeOpen] = useState(() => isMedicalIdComplete(loadMedicalId()) && window.localStorage.getItem(WELCOME_COMPLETED_KEY) !== "true");
  const [welcomeAutoSpeak, setWelcomeAutoSpeak] = useState(true);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraState, setCameraState] = useState<DriverCameraState>("idle");
  const cameraStateRef = useRef<DriverCameraState>("idle");
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const tr = (key: string, replacements?: Record<string, string | number>) => t(k.language, key, replacements);
  const driverName = loadMedicalId().name.trim() || "Driver";

  useEffect(() => {
    const timer = window.setTimeout(() => setBooted(true), 100);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => { cameraStateRef.current = cameraState; }, [cameraState]);
  useEffect(() => { cameraStreamRef.current = cameraStream; }, [cameraStream]);
  useEffect(() => { k.setDriverCameraState(cameraState); }, [cameraState, k]);

  const startAutomaticDriverCamera = useCallback(async () => {
    const currentStream = cameraStreamRef.current;
    if (currentStream?.getVideoTracks().some((track) => track.readyState === "live")) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("unsupported");
      return;
    }
    setCameraState("requesting");
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "user" }, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
      } catch (preferredCameraError) {
        const name = preferredCameraError instanceof DOMException ? preferredCameraError.name : "";
        if (name === "NotAllowedError" || name === "SecurityError") throw preferredCameraError;
        /* Some desktop cameras do not expose the requested device metadata.
           Retry automatically with the browser's default camera before
           classifying the hardware as unavailable. */
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = stream;
      setCameraStream(stream);
      setCameraState("streaming");
      stream.getVideoTracks().forEach((track) => {
        track.addEventListener("ended", () => {
          if (cameraStreamRef.current === stream) {
            cameraStreamRef.current = null;
            setCameraStream(null);
            setCameraState("interrupted");
          }
        }, { once: true });
      });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") setCameraState("blocked");
      else if (name === "NotFoundError" || name === "OverconstrainedError") setCameraState("unsupported");
      else setCameraState("interrupted");
    }
  }, []);

  /* The enrolled cockpit starts the privacy-gated camera request without a
     dashboard command. Returning focus after a browser permission update
     automatically retries a missing or interrupted stream. */
  useEffect(() => {
    if (!enrolled) return;
    primeVoiceAlerts();
    void startAutomaticDriverCamera();
    const retryWhenVisible = () => {
      if (!document.hidden && cameraStateRef.current !== "streaming") void startAutomaticDriverCamera();
    };
    window.addEventListener("focus", retryWhenVisible);
    document.addEventListener("visibilitychange", retryWhenVisible);
    return () => {
      window.removeEventListener("focus", retryWhenVisible);
      document.removeEventListener("visibilitychange", retryWhenVisible);
    };
  }, [enrolled, startAutomaticDriverCamera]);

  useEffect(() => () => cameraStream?.getTracks().forEach((track) => track.stop()), [cameraStream]);

  const exitQr = () => {
    setShowQr(false);
    k.clearSosQr();
  };

  const sosQrVisible = showQr || (k.sosDispatched && (k.sosQrActive || k.phase === "post"));
  if (sosQrVisible) {
    return <EmergencyQrScreen onBack={exitQr} sosActive={k.sosQrActive || k.phase === "post"} language={k.language} onEndAlert={() => { k.overrideOkay(); exitQr(); }} />;
  }

  if (!enrolled) {
    return <DriverEnrollment language={k.language} onToggleLanguage={k.toggleLanguage} onComplete={() => {
      const enrolledName = loadMedicalId().name.trim() || "Driver";
      /* The form submission is a driver gesture, so native speech can start
         reliably as the Live Console becomes armed. The overlay remains open
         as visual confirmation but does not duplicate the narration. */
      speakWelcome({ driverName: enrolledName, language: k.language });
      window.localStorage.removeItem(WELCOME_COMPLETED_KEY);
      setWelcomeAutoSpeak(false);
      setWelcomeOpen(true);
      setEnrolled(true);
    }} />;
  }

  const isUrgent = k.phase === "mid" || (k.phase === "post" && !k.sosDispatched);
  return (
    <div className={`relative min-h-screen transition-colors duration-500 ${isUrgent ? "bg-[oklch(0.145_0.03_25)]" : "bg-background"}`}>
      {welcomeOpen && <WelcomeOverlay language={k.language} driverName={driverName} autoSpeak={welcomeAutoSpeak} onDismiss={() => { window.localStorage.setItem(WELCOME_COMPLETED_KEY, "true"); setWelcomeOpen(false); }} />}
      {isUrgent && <div className="pointer-events-none fixed inset-0 z-50 sos-vignette" style={{ background: "radial-gradient(ellipse at center, transparent 55%, oklch(0.66 0.23 25 / 0.35) 100%)" }} aria-hidden />}

      <header className="sticky top-0 z-40 border-b border-border bg-[oklch(0.155_0.012_265/0.9)] backdrop-blur-md">
        <div className="flex items-center justify-between px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img src={SHIELD_LOGO} alt="Kavach shield" className="h-8 w-8" />
            <div><span className="instr-value text-sm font-bold uppercase tracking-[0.2em] text-foreground">Kavach</span><span className={`instr-value ml-2 rounded px-1.5 py-0.5 text-[9px] uppercase ${k.phase === "pre" ? "border border-nominal/40 text-nominal" : "border border-alert-red/60 text-alert-red alert-strobe"}`}>{k.phase === "pre" ? tr("protectionActive") : k.phase === "mid" ? tr("crashDetected") : tr("sosArmed")}</span><p className="mt-0.5 hidden font-mono text-[9px] text-foreground/55 sm:block">{tr("welcomeBack", { name: driverName })}</p></div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { setWelcomeAutoSpeak(false); setWelcomeOpen(true); }} className="hidden h-9 items-center gap-1.5 rounded-md border border-border bg-background/50 px-2.5 text-foreground/70 transition-all duration-150 active:scale-[0.94] hover:border-kavach/50 sm:flex"><BookOpen className="h-3.5 w-3.5 text-kavach" /><span className="instr-value text-[10px] uppercase tracking-wider">{tr("viewAppGuide")}</span></button>
            <button onClick={k.toggleLanguage} title={tr("switchLanguage")} aria-label={tr("switchLanguage")} className="flex h-9 items-center gap-1.5 rounded-md border border-kavach/35 bg-kavach/10 px-2.5 text-kavach transition-all duration-150 active:scale-[0.94] hover:border-kavach/60"><Languages className="h-3.5 w-3.5" /><span className="instr-value text-[10px] font-bold">{k.language === "en" ? "EN → हि" : "हि → EN"}</span></button>
            <div className={`hidden items-center gap-1.5 rounded-md border px-2.5 py-1.5 sm:flex ${k.soundOn ? "border-kavach/35 bg-kavach/10 text-kavach" : "border-border bg-background/50 text-muted-foreground"}`}><Volume2 className="h-3.5 w-3.5" /><span className="instr-value text-[10px] uppercase tracking-wider">{k.soundOn ? tr("aiVoiceOn") : tr("aiVoiceMuted")}</span></div>
            <button onClick={k.weatherMode === "auto" ? k.useManualWeather : k.useAutoWeather} className={`hidden items-center gap-1.5 rounded-md border px-2.5 py-1.5 sm:flex ${k.weatherMode === "auto" ? "border-nominal/35 bg-nominal/8 text-nominal" : "border-kavach/40 bg-kavach/8 text-kavach"}`}><Radio className="h-3.5 w-3.5" /><span className="instr-value text-[9px] uppercase">{k.weatherMode === "auto" ? tr("weatherAutoMode") : tr("weatherManualMode")}</span></button>
            <div className="hidden items-center gap-1.5 rounded-md border border-border bg-background/50 px-2.5 py-1.5 md:flex"><Gauge className="h-3.5 w-3.5 text-nominal" /><span className="instr-value text-[11px] text-foreground/80">{tr(k.weather.condition === "clear" ? "clearSkies" : k.weather.condition === "cloudy" ? "overcast" : k.weather.condition === "rain" ? "rainDetected" : k.weather.condition === "storm" ? "thunderstorm" : k.weather.condition === "snow" ? "snowDetected" : "denseFog")}</span></div>
            <button onClick={k.toggleSound} aria-label={tr("soundToggle")} className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background/50 text-foreground/70 transition-all duration-150 active:scale-[0.94] hover:border-kavach/50">{k.soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
          </div>
        </div>
      </header>

      <ModeSwitcher mode={k.mode} telemetry={k.modeTelemetry} language={k.language} onSetDiagnostic={k.setModeDiagnostic} />

      {k.phase !== "pre" && <div className="mx-4 mt-4 rounded-lg border border-alert-red/60 bg-alert-red/15 px-4 py-2.5 sm:mx-6"><span className="instr-value text-[12px] font-bold uppercase tracking-wider text-alert-red">{k.phase === "mid" ? `⚠ ${tr("crashConfirmed")}` : tr("responseInitiated")}</span></div>}

      <main className={`mx-4 mt-4 grid gap-4 pb-8 transition-opacity duration-300 sm:mx-6 lg:grid-cols-[1.2fr_1fr] ${booted ? "opacity-100" : "opacity-0"}`}>
        <section className="flex flex-col gap-4">
          <DriverCam isDrowsy={k.isDrowsy} drowsyAlarmed={k.drowsyAlarmed} eyesClosedMs={k.eyesClosedMs} headDown={k.headDown} headDownMs={k.headDownMs} drowsinessSource={k.drowsinessSource} distraction={k.distraction} distractionMs={k.gazeAwayMs} distractionAlarmed={k.distractionAlarmed} onStartClosure={k.startEyeClosure} onStopClosure={k.stopEyeClosure} onStartHeadNod={k.startHeadNod} onStopHeadNod={k.stopHeadNod} onStartDistraction={k.startDistraction} onStopDistraction={k.stopDistraction} language={k.language} earThreshold={k.weatherAdaptation.earThreshold} cameraStream={cameraStream} cameraState={cameraState} monitoringEnabled={k.mode === "active"} />
          <ForwardCollisionWarning telemetry={k.fcwTelemetry} language={k.language} weatherCondition={k.weather.condition} weatherAdaptation={k.weatherAdaptation} onSetDistance={k.setFcwDistance} onSetSpeed={k.setFcwSpeed} onSuddenCutIn={k.simulateFcwCutIn} onLiveObservation={k.registerFcwObservation} onCameraStatus={k.setFcwCameraStatus} onEvidenceFrame={k.recordEvidenceFrame} monitoringEnabled={k.mode === "active"} />
          <GTrace gForce={k.gForce} history={k.gHistory} ping={k.sensorPing} peakG={k.gForcePeak} motionPermission={k.motionPermission} language={k.language} canSimulate={k.phase === "pre"} onRequestPermission={k.requestMotionPermission} onSimulateImpact={() => k.triggerCrash(5.2, "simulator")} />
        </section>
        <section className="flex flex-col gap-4">
          <PassiveDrive telemetry={k.passiveDrive} onToggle={k.togglePassiveDrive} onSetSpeed={k.setPassiveDriveSpeed} onSimulateDrive={k.simulatePassiveDrive} onSimulateStop={k.simulatePassiveStop} onSimulateCall={k.simulatePassiveCall} onSimulateText={k.simulatePassiveText} onSimulateCriticalContact={k.simulateCriticalContact} onRunAutoTest={k.runPassiveDriveAutoTest} language={k.language} />
          <BlackspotDetection assessment={k.blackspotAssessment} position={k.blackspotPosition} tracking={k.blackspotTracking} simulation={k.blackspotSimulation} speedKmh={k.blackspotSpeedKmh} onSelectSimulation={k.selectBlackspotSimulation} onSetSimulationDistance={k.setBlackspotSimulationDistance} onSetSimulationSpeed={k.setBlackspotSimulationSpeed} onUseLiveGps={k.useLiveBlackspotGps} language={k.language} />
          <WeatherRisk weather={k.weather} mode={k.weatherMode} adaptation={k.weatherAdaptation} syncStatus={k.weatherSyncStatus} location={k.weatherLocation} lastSyncedAt={k.weatherLastSyncedAt} syncError={k.weatherSyncError} overrideAt={k.weatherOverrideAt} onUseAuto={k.useAutoWeather} onUseManual={k.useManualWeather} onSelectManualWeather={k.selectManualWeather} onRefreshLive={k.refreshLiveWeather} onCycle={k.cycleWeather} language={k.language} />
          <EvidenceVault telemetry={k.evidenceVault} language={k.language} onWipe={k.wipeEvidenceVault} />
          {k.phase === "post" && <SosCard seconds={k.sosSeconds} dispatched={k.sosDispatched} geo={k.geo} mapsUrl={k.mapsUrl} onOverride={k.overrideOkay} onManualDispatch={k.manualDispatch} voiceStatus={k.sosVoiceStatus} voiceSupported={k.sosVoiceSupported} voiceTranscript={k.sosVoiceTranscript} voiceError={k.sosVoiceError} onRetryVoice={k.retrySosVoiceListening} onSimulateVoiceCancel={k.simulateSosVoiceCancel} language={k.language} />}
          <FleetMap geo={k.geo} active={k.phase === "post" || k.sosDispatched} />
          <div className="panel flex items-center justify-between gap-3 p-3"><div><span className="instr-label block">{tr("motionSafetyChannel")}</span><p className="mt-1 font-mono text-[10px] text-foreground/55">{tr("motionSafetyDetail")}</p></div><span className="instr-value shrink-0 rounded-md border border-border bg-background/50 px-2.5 py-1 text-[10px] uppercase text-kavach">{k.mode === "passive" ? tr("passiveMode") : tr("activeMode")}</span></div>
        </section>
      </main>

      <footer className="mx-4 mb-6 sm:mx-6"><AlertLog entries={k.alertLog} phase={k.phase} /><div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1"><span className="instr-value text-[10px] text-muted-foreground/60">KAVACH EDGE-AI PROTOTYPE · ON-DEVICE MONITORING · GPS {k.geo.acquired ? "LOCKED" : "MOCK"}</span><button onClick={() => setShowQr(true)} className="instr-value rounded-md border border-kavach/40 bg-kavach/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-kavach transition-all duration-150 active:scale-[0.96] hover:bg-kavach/20">⬢ {k.sosDispatched ? `⬤ ${tr("qrLive")}` : tr("showEmergencyQr")}</button></div></footer>
    </div>
  );
}
