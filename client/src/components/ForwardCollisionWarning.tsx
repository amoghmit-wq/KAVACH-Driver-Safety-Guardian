/**
 * KAVACH — Forward Collision Warning road-ahead console.
 * Style: Night Shift Automotive HUD Minimalism — an asymmetric road viewport,
 * compact amber instrument channels, and alarm states that only use red when
 * the collision envelope is critical. The camera is always optional: the
 * deterministic pitch controls remain explicit when no road camera is active.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CarFront, Gauge, Radar, ShieldAlert, TriangleAlert } from "lucide-react";
import FcwOverlay from "@/components/FcwOverlay";
import type { FcwTelemetry, WeatherAdaptation } from "@/hooks/useKavach";
import type { WeatherCondition } from "@/lib/liveWeather";
import type { Language } from "@/lib/i18n";
import { t } from "@/lib/i18n";

interface ForwardCollisionWarningProps {
  telemetry: FcwTelemetry;
  language: Language;
  weatherCondition: WeatherCondition;
  weatherAdaptation: WeatherAdaptation;
  onSetDistance: (distanceM: number) => void;
  onSetSpeed: (speedKmh: number) => void;
  onSuddenCutIn: () => void;
  onLiveObservation: (observation: { boxHeightPct: number; growthRate: number; latencyMs: number }) => void;
  onCameraStatus: (status: FcwTelemetry["cameraStatus"]) => void;
  onEvidenceFrame?: (frameDataUrl: string) => void;
  monitoringEnabled: boolean;
}

type Candidate = { x: number; y: number; width: number; height: number; score: number } | null;

function formatTtc(value: number) {
  return Number.isFinite(value) && value < 99 ? `${value.toFixed(1)} s` : "—";
}

export default function ForwardCollisionWarning({
  telemetry,
  language,
  weatherCondition,
  weatherAdaptation,
  onSetDistance,
  onSetSpeed,
  onSuddenCutIn,
  onLiveObservation,
  onCameraStatus,
  onEvidenceFrame,
  monitoringEnabled,
}: ForwardCollisionWarningProps) {
  const tr = (key: string) => t(language, key);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previousLuma = useRef<Uint8Array | null>(null);
  const observationRef = useRef(onLiveObservation);
  const evidenceFrameRef = useRef(onEvidenceFrame);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [candidate, setCandidate] = useState<Candidate>(null);
  const [cameraError, setCameraError] = useState(false);

  useEffect(() => { observationRef.current = onLiveObservation; }, [onLiveObservation]);
  useEffect(() => { evidenceFrameRef.current = onEvidenceFrame; }, [onEvidenceFrame]);

  const stopCamera = useCallback(() => {
    stream?.getTracks().forEach((track) => track.stop());
    setStream(null);
    setCandidate(null);
    previousLuma.current = null;
    onCameraStatus("off");
  }, [onCameraStatus, stream]);

  const startCamera = useCallback(async () => {
    if (!monitoringEnabled) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(true);
      onCameraStatus("unavailable");
      return;
    }
    setCameraError(false);
    onCameraStatus("starting");
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setStream(nextStream);
      onCameraStatus("live");
    } catch {
      setCameraError(true);
      onCameraStatus("unavailable");
    }
  }, [monitoringEnabled, onCameraStatus]);

  useEffect(() => { if (!monitoringEnabled && stream) stopCamera(); }, [monitoringEnabled, stopCamera, stream]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
  }, [stream]);

  useEffect(() => () => stream?.getTracks().forEach((track) => track.stop()), [stream]);

  /* Local temporal-contrast fallback. It intentionally labels a moving region
   * as a contour candidate rather than claiming semantic vehicle recognition.
   * It gives the prototype a real on-device video path; production should swap
   * this fallback for a calibrated object-detection model and validation data. */
  useEffect(() => {
    if (!stream || !monitoringEnabled) return;
    let timeout: number | null = null;
    let cancelled = false;
    let lastEvidenceCaptureAt = 0;
    const scan = () => {
      const started = performance.now();
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        timeout = window.setTimeout(scan, 120);
        return;
      }
      const width = 160;
      const height = 90;
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.drawImage(video, 0, 0, width, height);
      if (evidenceFrameRef.current && performance.now() - lastEvidenceCaptureAt >= 900) {
        lastEvidenceCaptureAt = performance.now();
        evidenceFrameRef.current(canvas.toDataURL("image/jpeg", 0.45));
      }
      const pixels = context.getImageData(0, 0, width, height).data;
      const nextLuma = new Uint8Array(width * height);
      for (let index = 0; index < nextLuma.length; index++) {
        const offset = index * 4;
        nextLuma[index] = Math.round(pixels[offset] * 0.299 + pixels[offset + 1] * 0.587 + pixels[offset + 2] * 0.114);
      }
      const prior = previousLuma.current;
      previousLuma.current = nextLuma;
      if (prior) {
        const cols = 8;
        const rows = 5;
        const cellWidth = width / cols;
        const cellHeight = height / rows;
        let bestScore = 0;
        let bestCell = 0;
        for (let row = 1; row < rows; row++) {
          for (let col = 1; col < cols - 1; col++) {
            let diff = 0;
            let count = 0;
            const startX = Math.floor(col * cellWidth);
            const startY = Math.floor(row * cellHeight);
            for (let y = startY; y < startY + cellHeight; y += 2) {
              for (let x = startX; x < startX + cellWidth; x += 2) {
                diff += Math.abs(nextLuma[y * width + x] - prior[y * width + x]);
                count++;
              }
            }
            const score = diff / Math.max(1, count);
            if (score > bestScore) { bestScore = score; bestCell = row * cols + col; }
          }
        }
        const latencyMs = Math.max(1, Math.round(performance.now() - started));
        if (bestScore > 16) {
          const col = bestCell % cols;
          const row = Math.floor(bestCell / cols);
          const heightPct = Math.min(68, Math.max(14, Math.round(15 + bestScore * 1.25)));
          const detected: Candidate = { x: col * 12.5, y: row * 20, width: Math.min(72, heightPct * 1.35), height: heightPct, score: bestScore };
          setCandidate(detected);
          observationRef.current({ boxHeightPct: heightPct, growthRate: bestScore / 1000, latencyMs });
        } else {
          setCandidate(null);
          observationRef.current({ boxHeightPct: 8, growthRate: 0, latencyMs });
        }
      }
      if (!cancelled) timeout = window.setTimeout(scan, 120);
    };
    scan();
    return () => {
      cancelled = true;
      if (timeout) window.clearTimeout(timeout);
    };
  }, [monitoringEnabled, stream]);

  const riskTone = telemetry.risk === "critical" ? "text-alert-red" : telemetry.risk === "caution" ? "text-kavach" : "text-nominal";
  const riskIcon = telemetry.risk === "critical" ? TriangleAlert : telemetry.risk === "caution" ? ShieldAlert : ShieldAlert;
  const RiskIcon = riskIcon;
  const weatherBoost = weatherAdaptation.multiplier > 1;

  return (
    <section className={`panel overflow-hidden border-l-2 ${telemetry.risk === "critical" ? "border-l-alert-red" : "border-l-kavach"}`}>
      <div className="flex items-start justify-between gap-4 border-b border-kavach/20 px-4 py-3">
        <div>
          <p className="instr-label text-kavach">FCW_02 · {tr("fcwRoadCamera")}</p>
          <h2 className="mt-1 font-sora text-base font-bold uppercase tracking-wide text-foreground">{tr("fcwTitle")}</h2>
        </div>
        <div className={`flex items-center gap-1.5 border px-2 py-1 ${telemetry.risk === "critical" ? "border-alert-red/55 bg-alert-red/10" : telemetry.risk === "caution" ? "border-kavach/55 bg-kavach/10" : "border-nominal/35 bg-nominal/10"}`}>
          <RiskIcon className={`h-3.5 w-3.5 ${riskTone}`} />
          <span className={`instr-value text-[9px] font-bold uppercase ${riskTone}`}>{telemetry.risk === "critical" ? tr("fcwCritical") : telemetry.risk === "caution" ? tr("fcwClosing") : tr("fcwSafe")}</span>
        </div>
      </div>

      <div className="relative aspect-video overflow-hidden bg-black/70">
        {stream ? (
          <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_20%,oklch(0.25_0.03_265/0.56),transparent_42%),linear-gradient(135deg,oklch(0.08_0.01_265),oklch(0.13_0.015_265))]">
            <div className="relative flex h-20 w-32 items-center justify-center border border-kavach/35 bg-black/35">
              <div className="absolute -left-1 -top-1 h-5 w-5 border-l-2 border-t-2 border-kavach" />
              <div className="absolute -right-1 -top-1 h-5 w-5 border-r-2 border-t-2 border-kavach" />
              <div className="absolute -bottom-1 -left-1 h-5 w-5 border-b-2 border-l-2 border-kavach" />
              <div className="absolute -bottom-1 -right-1 h-5 w-5 border-b-2 border-r-2 border-kavach" />
              <CarFront className="h-8 w-8 text-kavach/65" />
            </div>
            <span className="mt-4 font-mono text-[10px] uppercase tracking-[0.14em] text-foreground/55">{cameraError ? tr("fcwCameraFallback") : tr("fcwRoadCamera")}</span>
          </div>
        )}
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        {candidate && stream && (
          <div className="pointer-events-none absolute border border-kavach/85 shadow-[0_0_18px_oklch(0.78_0.16_75/0.35)]" style={{ left: `${candidate.x}%`, top: `${candidate.y}%`, width: `${candidate.width}%`, height: `${candidate.height}%` }}>
            <span className="absolute -top-5 left-0 whitespace-nowrap bg-kavach px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase text-black">{tr("fcwContourCandidate")}</span>
          </div>
        )}
        <FcwOverlay risk={telemetry.risk} language={language} ttcSeconds={telemetry.ttcSeconds} distanceM={telemetry.distanceM} boxHeightPct={telemetry.boxHeightPct} />
        <div className="absolute left-3 top-3 flex items-center gap-1.5 bg-black/65 px-2 py-1 backdrop-blur-sm">
          <span className={`h-1.5 w-1.5 rounded-full ${stream ? "bg-nominal" : "bg-kavach"}`} />
          <span className="font-mono text-[8px] font-bold uppercase tracking-[0.12em] text-foreground/75">{stream ? tr("fcwCameraLive") : tr("fcwCameraFallback")}</span>
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between border-t border-kavach/20 bg-black/65 px-2 py-1.5 font-mono text-[9px] text-foreground/65 backdrop-blur-sm">
          <span>{candidate ? tr("fcwContourCandidate") : tr("fcwNoCandidate")}</span><span>{telemetry.latencyMs} MS</span>
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-kavach/20 border-b border-kavach/20 bg-black/25">
        {[
          { label: tr("fcwTtc"), value: formatTtc(telemetry.ttcSeconds), tone: riskTone },
          { label: tr("fcwDistance"), value: `${Math.round(telemetry.distanceM)} m`, tone: riskTone },
          { label: tr("fcwLatency"), value: `${telemetry.latencyMs} ms`, tone: "text-kavach" },
        ].map((metric) => <div key={metric.label} className="min-w-0 px-3 py-2.5"><p className="instr-label text-[8px]">{metric.label}</p><p className={`mt-1 font-mono text-base font-bold ${metric.tone}`}>{metric.value}</p></div>)}
      </div>

      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3 border-y border-border/70 py-2 font-mono text-[9px] uppercase tracking-[0.11em]">
          <span className="flex items-center gap-1.5 text-foreground/55"><Radar className="h-3.5 w-3.5 text-kavach" />{weatherBoost ? tr("fcwWeatherBoost") : tr("fcwNominalSensitivity")}</span>
          <span className="text-kavach">{weatherBoost ? `×${weatherAdaptation.multiplier.toFixed(2)}` : "×1.00"}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-2"><span className="instr-label block">{tr("fcwDistanceControl")} · {Math.round(telemetry.distanceM)} m</span><input aria-label={tr("fcwDistanceControl")} type="range" min="2" max="100" step="1" value={telemetry.distanceM} onChange={(event) => onSetDistance(Number(event.target.value))} className="w-full accent-[oklch(0.78_0.16_75)]" /></label>
          <label className="space-y-2"><span className="instr-label block">{tr("fcwSpeedControl")} · {Math.round(telemetry.speedKmh)} km/h</span><input aria-label={tr("fcwSpeedControl")} type="range" min="0" max="120" step="1" value={telemetry.speedKmh} onChange={(event) => onSetSpeed(Number(event.target.value))} className="w-full accent-[oklch(0.78_0.16_75)]" /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={stream ? stopCamera : startCamera} className="flex items-center gap-1.5 border border-kavach/45 bg-kavach/5 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-kavach transition-colors hover:bg-kavach/15 active:scale-[0.97]">{stream ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}{stream ? tr("fcwCameraStop") : tr("fcwCameraStart")}</button>
          <button type="button" onClick={onSuddenCutIn} className="flex items-center gap-1.5 border border-alert-red/55 bg-alert-red/10 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-alert-red transition-colors hover:bg-alert-red/20 active:scale-[0.97]"><Gauge className="h-3.5 w-3.5" />{tr("fcwCutIn")}</button>
        </div>
        <p className="font-mono text-[9px] leading-relaxed text-muted-foreground">{tr("fcwDemoNote")} {stream && ` ${tr("fcwLocalFallback")}`}</p>
      </div>
    </section>
  );
}
