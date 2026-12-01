/**
 * KAVACH — MediaPipe Tasks Vision driver-monitoring engine.
 * Style: Night Shift Automotive HUD Minimalism — one version-locked WASM runtime
 * and explicitly fetched model provide deterministic, local landmark processing.
 */
// MediaPipe 0.10.3 ships vision.d.ts but omits it from its ESM export map.
// The runtime entry is correct; this expectation isolates that package defect.
// @ts-ignore MediaPipe 0.10.3 ESM export map does not expose vision.d.ts consistently
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

const TASKS_VERSION = "0.10.3";
const WASM_ROOT = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}/wasm`;
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export type EngineStatus = "idle" | "loading" | "ready" | "error";
export type VisionLandmark = { x: number; y: number; z?: number };

let loadPromise: Promise<FaceLandmarker> | null = null;
let faceLandmarker: FaceLandmarker | null = null;
let status: EngineStatus = "idle";
let lastError = "";
const listeners = new Set<(nextStatus: EngineStatus) => void>();
let mediaPipeConsoleFilterInstalled = false;

/**
 * MediaPipe's TFLite runtime writes this one successful CPU-fallback notice to
 * console.error. The prototype's development collector treats it as a product
 * error even though the face engine has initialized correctly. Filter only this
 * exact informational line; camera, model, and all other runtime errors remain
 * visible to diagnostics.
 */
function installMediaPipeConsoleFilter() {
  if (mediaPipeConsoleFilterInstalled || typeof window === "undefined") return;
  mediaPipeConsoleFilterInstalled = true;

  const originalError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const isXnnpackStartupNotice = args.some((arg) =>
      typeof arg === "string" && /Created TensorFlow Lite XNNPACK delegate for CPU\.?/i.test(arg)
    );
    if (isXnnpackStartupNotice) return;
    originalError(...args);
  };
}

function notify() {
  listeners.forEach((listener) => listener(status));
}

function setStatus(nextStatus: EngineStatus, error = "") {
  status = nextStatus;
  lastError = error;
  notify();
}

function readableError(error: unknown) {
  const detail = error instanceof Error ? error.message : "Unknown initialization failure";
  if (/fetch|network|download|cors/i.test(detail)) return "Vision model download failed. Check the network connection and reload.";
  if (/webgl|gpu/i.test(detail)) return "GPU vision setup failed. Local CPU processing is unavailable.";
  return `Vision engine setup failed: ${detail}`;
}

export function onEngineStatus(listener: (nextStatus: EngineStatus) => void) {
  listeners.add(listener);
  listener(status);
  return () => {
    listeners.delete(listener);
  };
}

export function getEngineError() {
  return lastError;
}

/**
 * Initializes MediaPipe once per browser context. The model is fetched explicitly
 * before FaceLandmarker is constructed, so a bad asset URL becomes a terminal,
 * readable error instead of an endless reload cycle.
 */
export async function initFaceEngine(): Promise<FaceLandmarker> {
  if (faceLandmarker) return faceLandmarker;
  if (loadPromise) return loadPromise;

  installMediaPipeConsoleFilter();
  setStatus("loading");
  loadPromise = (async () => {
    try {
      const [vision, modelResponse] = await Promise.all([
        FilesetResolver.forVisionTasks(WASM_ROOT),
        fetch(MODEL_URL, { cache: "force-cache" }),
      ]);

      if (!modelResponse.ok) throw new Error(`model download failed: ${modelResponse.status}`);
      const modelAssetBuffer = await modelResponse.arrayBuffer();

      try {
        faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetBuffer: new Uint8Array(modelAssetBuffer), delegate: "GPU" },
          runningMode: "VIDEO",
          numFaces: 1,
        });
      } catch (gpuError) {
        // Some mobile and virtualized browsers do not expose a usable GPU delegate.
        // Retain live monitoring through the same explicitly fetched local model.
        faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetBuffer: new Uint8Array(modelAssetBuffer), delegate: "CPU" },
          runningMode: "VIDEO",
          numFaces: 1,
        });
        void gpuError;
      }

      setStatus("ready");
      return faceLandmarker;
    } catch (error) {
      const message = readableError(error);
      setStatus("error", message);
      throw new Error(message);
    } finally {
      if (!faceLandmarker) loadPromise = null;
    }
  })();

  return loadPromise;
}

export function detectFaceFrame(video: HTMLVideoElement, timestamp: number) {
  if (!faceLandmarker) throw new Error("Vision engine is not initialized");
  return faceLandmarker.detectForVideo(video, timestamp);
}

/**
 * EAR from MediaPipe Face Landmarker eye contours. EAR < 0.20 indicates a
 * sustained eyelid closure when paired with the dashboard's 2-second timer.
 */
export function eyeAspectRatio(points: VisionLandmark[]): number {
  const left = eyeEAR(points, 33, 133, 159, 145, 158, 153);
  const right = eyeEAR(points, 362, 263, 386, 374, 387, 373);
  return (left + right) / 2;
}

function eyeEAR(points: VisionLandmark[], outer: number, inner: number, topA: number, bottomA: number, topB: number, bottomB: number) {
  const a = distance(points[topA], points[bottomA]);
  const b = distance(points[topB], points[bottomB]);
  const width = distance(points[outer], points[inner]);
  return width === 0 ? 0 : (a + b) / (2 * width);
}

/** Normalized nose displacement relative to eye center; sustained > 0.18 is gaze-away. */
export function distractionScore(points: VisionLandmark[]): number {
  const leftEye = center(points[33], points[133]);
  const rightEye = center(points[362], points[263]);
  const eyeCenter = center(leftEye, rightEye);
  const faceWidth = distance(points[33], points[263]) * 1.2;
  return faceWidth === 0 ? 0 : Math.abs(points[1].x - eyeCenter.x) / faceWidth;
}

/**
 * Returns a normalized face-mesh pitch proxy. It compares the nose position with
 * the eye line across the current face height, allowing DriverCam to calibrate
 * the driver's upright baseline and detect a sustained downward nod without
 * depending on visible eyelids. Positive values indicate a downward movement.
 */
export function headPitchScore(points: VisionLandmark[]): number | null {
  const nose = points[1];
  const forehead = points[10];
  const chin = points[152];
  const leftEye = center(points[33], points[133]);
  const rightEye = center(points[362], points[263]);
  const eyeLine = center(leftEye, rightEye);
  if (!nose || !forehead || !chin) return null;
  const faceHeight = distance(forehead, chin);
  if (faceHeight < 0.001) return null;
  return ((nose.y - eyeLine.y) / faceHeight) * 100;
}

function distance(a?: VisionLandmark, b?: VisionLandmark) {
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function center(a?: VisionLandmark, b?: VisionLandmark) {
  if (!a || !b) return { x: 0, y: 0 };
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
