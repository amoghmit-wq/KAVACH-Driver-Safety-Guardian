declare module "@mediapipe/tasks-vision" {
  export interface FaceLandmarkerResult {
    faceLandmarks: Array<Array<{ x: number; y: number; z?: number }>>;
  }

  export interface FaceLandmarkerOptions {
    baseOptions: {
      modelAssetBuffer: Uint8Array;
      delegate?: "GPU" | "CPU";
    };
    runningMode: "VIDEO";
    numFaces: number;
  }

  export class FilesetResolver {
    static forVisionTasks(wasmRoot: string): Promise<unknown>;
  }

  export class FaceLandmarker {
    static createFromOptions(vision: unknown, options: FaceLandmarkerOptions): Promise<FaceLandmarker>;
    detectForVideo(video: HTMLVideoElement, timestamp: number): FaceLandmarkerResult;
  }
}
