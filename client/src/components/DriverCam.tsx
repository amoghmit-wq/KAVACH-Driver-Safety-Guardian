/**
 * KAVACH — Driver monitoring panel.
 * Style: Night Shift Automotive HUD Minimalism — MediaPipe landmarks are processed
 * locally from the automatic driver-facing stream, with terminal state messaging
 * instead of demo fallbacks or uncontrolled reload loops.
 */
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, RefreshCw, ScanFace } from "lucide-react";
import { detectFaceFrame, distractionScore, eyeAspectRatio, getEngineError, headPitchScore, initFaceEngine, onEngineStatus, type EngineStatus, type VisionLandmark } from "@/lib/faceEngine";
import { t, type Language } from "@/lib/i18n";

interface DriverCamProps {
  isDrowsy: boolean;
  drowsyAlarmed: boolean;
  eyesClosedMs: number;
  headDown: boolean;
  headDownMs: number;
  drowsinessSource: "eyes" | "head" | null;
  distraction: boolean;
  distractionMs: number;
  distractionAlarmed: boolean;
  onStartClosure: () => void;
  onStopClosure: () => void;
  onStartHeadNod: () => void;
  onStopHeadNod: () => void;
  onStartDistraction: () => void;
  onStopDistraction: () => void;
  language: Language;
  earThreshold: number;
  cameraStream: MediaStream | null;
  cameraState: DriverCameraState;
  monitoringEnabled: boolean;
}

export type DriverCameraState = "idle" | "requesting" | "streaming" | "blocked" | "unsupported" | "interrupted";

const EYE_INDICES = new Set([33, 133, 159, 145, 158, 153, 362, 263, 386, 374, 387, 373]);

export default function DriverCam({
  isDrowsy,
  drowsyAlarmed,
  eyesClosedMs,
  headDown,
  headDownMs,
  drowsinessSource,
  distraction,
  distractionMs,
  distractionAlarmed,
  onStartClosure,
  onStopClosure,
  onStartHeadNod,
  onStopHeadNod,
  onStartDistraction,
  onStopDistraction,
  language,
  earThreshold,
  cameraStream,
  cameraState,
  monitoringEnabled,
}: DriverCamProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastFrameRef = useRef(0);
  const lockFramesRef = useRef(0);
  const wakeFramesRef = useRef(0);
  const drowsyAlarmedRef = useRef(drowsyAlarmed);
  const earThresholdRef = useRef(earThreshold);
  const pitchBaselineRef = useRef<number | null>(null);
  const pitchSamplesRef = useRef<number[]>([]);
  const headNodFramesRef = useRef(0);
  const headUprightFramesRef = useRef(0);
  const [engineStatus, setEngineStatus] = useState<EngineStatus>("idle");
  const [engineError, setEngineError] = useState("");
  const [faceLocked, setFaceLocked] = useState(false);
  const [ear, setEar] = useState<number | null>(null);
  const [gaze, setGaze] = useState<number | null>(null);
  const [pitch, setPitch] = useState<number | null>(null);
  const [fps, setFps] = useState(0);
  const [latency, setLatency] = useState(0);
  const [visionRetry, setVisionRetry] = useState(0);
  const closureRatio = Math.min(eyesClosedMs / 2000, 1);
  const liveCamera = Boolean(cameraStream);
  const cameraMessage =
    cameraState === "requesting" || cameraState === "idle"
      ? t(language, "visionRequesting")
      : cameraState === "blocked"
        ? t(language, "cameraBlocked")
        : cameraState === "unsupported"
          ? t(language, "cameraUnsupported")
          : t(language, "cameraInterrupted");

  const status = !monitoringEnabled
    ? t(language, "modeVisionPaused")
    : !liveCamera && cameraState !== "streaming"
    ? cameraMessage
    : engineStatus === "error"
      ? engineError || t(language, "visionError")
      : drowsyAlarmed
        ? t(language, "alertActive")
        : headDown
          ? t(language, "headDown")
        : isDrowsy
          ? t(language, "eyesClosed")
          : distractionAlarmed
            ? t(language, "gazeAway")
            : liveCamera && faceLocked
              ? t(language, "faceScanLocked")
              : t(language, "loadingVision");

  useEffect(() => onEngineStatus((nextStatus) => {
    setEngineStatus(nextStatus);
    if (nextStatus === "error") setEngineError(getEngineError());
  }), []);

  useEffect(() => {
    drowsyAlarmedRef.current = drowsyAlarmed;
  }, [drowsyAlarmed]);

  useEffect(() => { earThresholdRef.current = earThreshold; }, [earThreshold]);

  useEffect(() => {
    if (!cameraStream || !monitoringEnabled) {
      setFaceLocked(false);
      setEar(null);
      setGaze(null);
      setPitch(null);
      return;
    }

    let cancelled = false;
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = cameraStream;
    lockFramesRef.current = 0;
    wakeFramesRef.current = 0;
    pitchBaselineRef.current = null;
    pitchSamplesRef.current = [];
    headNodFramesRef.current = 0;
    headUprightFramesRef.current = 0;
    lastFrameRef.current = 0;
    setFaceLocked(false);
    setEngineError("");

    const clearOverlay = () => {
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    };

    const drawPoints = (points: VisionLandmark[]) => {
      const canvas = canvasRef.current;
      const source = videoRef.current;
      if (!canvas || !source || !source.videoWidth || !source.videoHeight) return;
      canvas.width = source.videoWidth;
      canvas.height = source.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, canvas.width, canvas.height);
      const xValues = points.map((point) => point.x * canvas.width);
      const yValues = points.map((point) => point.y * canvas.height);
      const minX = Math.min(...xValues);
      const maxX = Math.max(...xValues);
      const minY = Math.min(...yValues);
      const maxY = Math.max(...yValues);
      context.strokeStyle = drowsyAlarmedRef.current ? "rgba(255,80,75,0.98)" : "rgba(244,178,53,0.92)";
      context.lineWidth = Math.max(1.5, canvas.width / 600);
      context.setLineDash([8, 6]);
      context.strokeRect(minX, minY, maxX - minX, maxY - minY);
      context.setLineDash([]);
      points.forEach((point, index) => {
        context.beginPath();
        context.fillStyle = EYE_INDICES.has(index) ? "rgba(76,227,177,1)" : "rgba(244,178,53,0.82)";
        context.arc(point.x * canvas.width, point.y * canvas.height, EYE_INDICES.has(index) ? 2.8 : 1.35, 0, Math.PI * 2);
        context.fill();
      });
    };

    const startVision = async () => {
      try {
        await video.play();
        await initFaceEngine();
        if (cancelled) return;

        const scan = () => {
          if (cancelled) return;
          const source = videoRef.current;
          if (source && source.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
            try {
              const started = performance.now();
              const result = detectFaceFrame(source, started);
              const points = result.faceLandmarks[0] as VisionLandmark[] | undefined;
              if (points?.length) {
                drawPoints(points);
                lockFramesRef.current += 1;
                if (lockFramesRef.current >= 3) setFaceLocked(true);
                const nextEar = eyeAspectRatio(points);
                const nextGaze = distractionScore(points);
                const pitchScore = headPitchScore(points);
                setEar(nextEar);
                setGaze(nextGaze);
                if (pitchScore !== null) {
                  if (pitchBaselineRef.current === null && pitchSamplesRef.current.length < 24) {
                    pitchSamplesRef.current.push(pitchScore);
                    if (pitchSamplesRef.current.length === 24) {
                      pitchBaselineRef.current = pitchSamplesRef.current.reduce((sum, value) => sum + value, 0) / pitchSamplesRef.current.length;
                    }
                    setPitch(null);
                  } else {
                    const relativePitch = pitchScore - (pitchBaselineRef.current ?? pitchScore);
                    setPitch(relativePitch);
                    if (relativePitch > 5.5) {
                      headNodFramesRef.current += 1;
                      headUprightFramesRef.current = 0;
                      if (headNodFramesRef.current >= 3) onStartHeadNod();
                    } else {
                      headNodFramesRef.current = 0;
                      headUprightFramesRef.current += 1;
                      if (headUprightFramesRef.current >= 6) onStopHeadNod();
                    }
                  }
                }
                if (lockFramesRef.current >= 3 && nextEar < earThresholdRef.current) {
                  wakeFramesRef.current = 0;
                  onStartClosure();
                } else if (drowsyAlarmedRef.current) {
                  /* A single open-eye frame must not silence a loud drowsiness
                     siren. Confirm a stable reopening margin across frames. */
                  wakeFramesRef.current = nextEar > earThresholdRef.current + 0.035 ? wakeFramesRef.current + 1 : 0;
                  if (wakeFramesRef.current >= 6) {
                    wakeFramesRef.current = 0;
                    onStopClosure();
                  }
                } else {
                  onStopClosure();
                }
                if (nextGaze > 0.18) onStartDistraction();
                else onStopDistraction();
                const now = performance.now();
                setLatency(Math.round(now - started));
                if (lastFrameRef.current) setFps(Math.min(30, Math.round(1000 / (now - lastFrameRef.current))));
                lastFrameRef.current = now;
              } else {
                lockFramesRef.current = 0;
                setFaceLocked(false);
                setEar(null);
                setGaze(null);
                setPitch(null);
                wakeFramesRef.current = 0;
                /* Once the loud alarm has started, a missing face cannot be
                   treated as a wake-up confirmation. */
                if (!drowsyAlarmedRef.current) onStopClosure();
                if (!drowsyAlarmedRef.current) onStopHeadNod();
                onStopDistraction();
                clearOverlay();
              }
            } catch (error) {
              setEngineError(error instanceof Error ? error.message : t(language, "visionError"));
              setEngineStatus("error");
              return;
            }
          }
          animationFrameRef.current = window.requestAnimationFrame(scan);
        };

        animationFrameRef.current = window.requestAnimationFrame(scan);
      } catch (error) {
        if (!cancelled) {
          setEngineError(error instanceof Error ? error.message : t(language, "visionError"));
          setEngineStatus("error");
        }
      }
    };

    void startVision();
    return () => {
      cancelled = true;
      if (animationFrameRef.current) window.cancelAnimationFrame(animationFrameRef.current);
      onStopClosure();
      onStopHeadNod();
      onStopDistraction();
    };
  }, [cameraStream, language, monitoringEnabled, onStartClosure, onStartDistraction, onStartHeadNod, onStopClosure, onStopDistraction, onStopHeadNod, visionRetry]);

  const retryVision = () => {
    setEngineError("");
    setEngineStatus("loading");
    setVisionRetry((attempt) => attempt + 1);
  };

  return (
    <div className="panel relative flex flex-col overflow-hidden scanlines">
      <div className="flex items-center justify-between px-4 pb-2 pt-3">
        <span className="instr-label">{t(language, "cameraMonitor")}</span>
        <span className={`instr-value text-[11px] ${engineStatus === "error" || drowsyAlarmed ? "text-alert-red" : isDrowsy || engineStatus === "loading" ? "text-kavach" : liveCamera && faceLocked ? "text-nominal" : "text-foreground/65"}`}>{status}</span>
      </div>

      <div className="relative mx-3 mb-3 aspect-[4/3] overflow-hidden rounded-lg bg-[oklch(0.12_0.01_265)]">
        {liveCamera ? (
          <>
            <video ref={videoRef} muted playsInline className="absolute inset-0 h-full w-full object-cover [transform:scaleX(-1)]" />
            <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full [transform:scaleX(-1)]" />
            <div className="absolute inset-0 bg-gradient-to-t from-[oklch(0.09_0.01_265/0.5)] via-transparent to-[oklch(0.09_0.01_265/0.12)]" />
            <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-md bg-[oklch(0.12_0.01_265/0.88)] px-2 py-1 backdrop-blur-sm"><ScanFace className={`h-3.5 w-3.5 ${faceLocked ? "text-nominal" : "text-kavach"}`} /><span className="instr-value text-[10px] text-foreground/85">{faceLocked ? t(language, "faceScanLocked") : t(language, "loadingVision")}</span></div>
            <div className="absolute right-3 top-3 rounded-md bg-[oklch(0.12_0.01_265/0.88)] px-2 py-1 backdrop-blur-sm"><span className={`instr-value text-[9px] ${engineStatus === "ready" ? "text-nominal" : engineStatus === "error" ? "text-alert-red" : "text-kavach"}`}>{engineStatus === "ready" ? t(language, "visionOnline") : engineStatus === "error" ? t(language, "visionError") : t(language, "loadingVision")}</span></div>
            <div className="absolute bottom-3 left-3 flex items-center gap-3 rounded-md bg-[oklch(0.12_0.01_265/0.88)] px-2 py-1.5 backdrop-blur-sm"><span className="instr-label text-[8px] text-foreground/50">EAR</span><span className={`font-mono text-xs font-bold ${ear !== null && ear < earThreshold ? "text-alert-red" : "text-nominal"}`}>{ear === null ? "—" : ear.toFixed(3)}</span><span className={`font-mono text-[10px] ${pitch !== null && pitch > 5.5 ? "text-alert-red" : "text-foreground/60"}`}>PT {pitch === null ? "CAL" : `${pitch > 0 ? "+" : ""}${pitch.toFixed(1)}°`}</span><span className={`font-mono text-[10px] ${gaze !== null && gaze > 0.18 ? "text-kavach" : "text-foreground/60"}`}>GZ {gaze === null ? "—" : gaze.toFixed(2)}</span></div>
            <div className="absolute bottom-3 right-3 rounded-md bg-[oklch(0.12_0.01_265/0.88)] px-2 py-1.5 font-mono text-[9px] text-foreground/70 backdrop-blur-sm">{fps || "—"} FPS · {latency || "—"}ms</div>
            {engineStatus === "error" && <div className="absolute inset-0 grid place-items-center bg-[oklch(0.1_0.01_265/0.92)] px-5 text-center"><div className="space-y-3"><span className="block instr-value text-[11px] text-alert-red">{engineError || t(language, "visionError")}</span><button type="button" onClick={retryVision} className="mx-auto inline-flex items-center gap-2 border border-kavach/55 bg-kavach/10 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-kavach transition-colors hover:bg-kavach/20 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-kavach"><RefreshCw className="h-3.5 w-3.5" />{t(language, "retryVision")}</button></div></div>}
          </>
        ) : <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_45%,oklch(0.2_0.05_75/0.35),transparent_40%),oklch(0.09_0.01_265)] px-8 text-center"><div className="space-y-3"><ScanFace className="mx-auto h-8 w-8 text-kavach shield-pulse" /><p className="instr-value text-[11px] text-foreground/80">{cameraMessage}</p><p className="font-mono text-[9px] uppercase tracking-[0.12em] text-foreground/45">LOCAL ONLY · NO FACE DATA STORED</p></div></div>}
        {isDrowsy && <div className="absolute right-3 top-9 flex items-center gap-1.5 rounded-md bg-[oklch(0.12_0.01_265/0.86)] px-2 py-1 backdrop-blur-sm">{drowsyAlarmed ? <EyeOff className="h-3.5 w-3.5 text-alert-red" /> : <Eye className="h-3.5 w-3.5 text-kavach" />}<span className={`instr-value text-[10px] ${drowsyAlarmed ? "text-alert-red" : "text-kavach"}`}>{drowsinessSource === "head" ? `${t(language, "headDown")} ${headDownMs}ms` : `${t(language, "closed")} ${eyesClosedMs}ms`}</span></div>}
        {distraction && <div className={`absolute left-3 top-12 flex items-center gap-1.5 rounded-md px-2 py-1 backdrop-blur-sm ${distractionAlarmed ? "bg-kavach/25" : "bg-[oklch(0.12_0.01_265/0.86)]"}`}><span className="instr-value text-[10px] text-kavach">{t(language, "gazeAway").toUpperCase()} {(distractionMs / 1000).toFixed(1)}s</span></div>}
        {drowsyAlarmed && <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 border border-alert-red/80 bg-alert-red/90 px-3 py-2 text-center alert-strobe"><span className="font-mono text-xs font-black tracking-[0.08em] text-white">{drowsinessSource === "head" ? t(language, "headNodDetected") : t(language, "drowsinessDetected")}</span></div>}
        {drowsyAlarmed && <div className="absolute inset-0 bg-alert-red/25 alert-strobe" aria-hidden="true" />}
      </div>

      <div className="mx-3 mb-3 space-y-3 border-t border-border/60 pt-3">
        <div className="flex items-center justify-between gap-3"><p className="instr-label">{t(language, "handsFreeWatch")}</p><span className="instr-value text-[10px] text-nominal">{t(language, "localEdge")}</span></div>
        <div className="grid grid-cols-2 gap-px overflow-hidden border border-border/70 bg-border/70 sm:grid-cols-5"><div className="bg-background/75 px-2.5 py-2"><span className="instr-label block text-[8px] text-foreground/45">LIVE EAR</span><span className={`mt-1 block font-mono text-sm font-bold ${ear !== null && ear < earThreshold ? "text-alert-red" : "text-nominal"}`}>{ear === null ? "—" : ear.toFixed(3)}</span></div><div className="bg-background/75 px-2.5 py-2"><span className="instr-label block text-[8px] text-foreground/45">EAR TRIP</span><span className="mt-1 block font-mono text-sm font-bold text-kavach">{earThreshold.toFixed(3)}</span></div><div className="bg-background/75 px-2.5 py-2"><span className="instr-label block text-[8px] text-foreground/45">{t(language, "headPose")}</span><span className={`mt-1 block font-mono text-sm font-bold ${pitch !== null && pitch > 5.5 ? "text-alert-red" : "text-foreground/75"}`}>{pitch === null ? "CAL" : `${pitch > 0 ? "+" : ""}${pitch.toFixed(1)}°`}</span></div><div className="bg-background/75 px-2.5 py-2"><span className="instr-label block text-[8px] text-foreground/45">{t(language, "headDownDuration")}</span><span className={`mt-1 block font-mono text-sm font-bold ${headDown ? "text-kavach" : "text-foreground/75"}`}>{headDownMs}ms</span></div><div className="bg-background/75 px-2.5 py-2"><span className="instr-label block text-[8px] text-foreground/45">{t(language, "detectionLatency")}</span><span className="mt-1 block font-mono text-sm font-bold text-foreground/75">{latency || "—"}ms</span></div></div>
      </div>
    </div>
  );
}
