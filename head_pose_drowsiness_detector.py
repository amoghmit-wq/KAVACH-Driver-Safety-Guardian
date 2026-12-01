"""Automated head-nod drowsiness detector.

Install once:
    pip install opencv-python mediapipe numpy pyttsx3

Run:
    python head_pose_drowsiness_detector.py

The monitor starts automatically. Press q only to close the application.
"""

from __future__ import annotations

import math
import platform
import queue
import sys
import threading
import time
from dataclasses import dataclass
from typing import Optional

import cv2
import mediapipe as mp
import numpy as np


# Six stable Face Mesh anchors. HPR deliberately does not use eyelid points,
# so head-pose detection continues whenever these face-outline points remain
# trackable through sunglasses or partial eye occlusion.
LANDMARKS = {
    "nose": 1,
    "chin": 152,
    "left_eye_outer": 33,
    "right_eye_outer": 263,
    "left_mouth": 61,
    "right_mouth": 291,
}

# Canonical 3D face model in arbitrary millimetre-like units. The scale affects
# translation but not the rotation (pitch) that solvePnP returns.
MODEL_POINTS = np.array(
    [
        (0.0, 0.0, 0.0),        # Nose tip
        (0.0, -330.0, -65.0),   # Chin
        (-225.0, 170.0, -135.0),  # Left eye outer corner
        (225.0, 170.0, -135.0),   # Right eye outer corner
        (-150.0, -150.0, -125.0),  # Left mouth corner
        (150.0, -150.0, -125.0),   # Right mouth corner
    ],
    dtype=np.float64,
)


@dataclass
class HeadPose:
    pitch_degrees: float
    rvec: np.ndarray
    tvec: np.ndarray


class SpeechWorker:
    """Runs pyttsx3 away from the frame loop so TTS never drops camera frames."""

    def __init__(self) -> None:
        self._messages: queue.Queue[str] = queue.Queue(maxsize=2)
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def say_once(self, text: str) -> None:
        try:
            self._messages.put_nowait(text)
        except queue.Full:
            pass  # One alert is already queued or speaking.

    def _run(self) -> None:
        try:
            import pyttsx3

            engine = pyttsx3.init()
            engine.setProperty("rate", 170)
            engine.setProperty("volume", 1.0)
        except Exception as error:  # Camera/HUD remain functional without TTS.
            print(f"[TTS unavailable] {error}")
            engine = None

        while True:
            message = self._messages.get()
            if engine is not None:
                engine.say(message)
                engine.runAndWait()


def play_chime() -> None:
    """Immediate best-effort alert tone without adding an audio dependency."""
    try:
        if platform.system() == "Windows":
            import winsound

            winsound.Beep(1047, 170)
            winsound.Beep(1319, 220)
            return
    except Exception:
        pass
    # Most desktop terminals render the bell; production apps can replace this
    # with their own low-latency audio mixer.
    sys.stdout.write("\a")
    sys.stdout.flush()


def camera_matrix(width: int, height: int) -> np.ndarray:
    """Approximate intrinsics from frame geometry; calibrate for deployment."""
    focal_length = float(width)
    return np.array(
        [[focal_length, 0.0, width / 2.0], [0.0, focal_length, height / 2.0], [0.0, 0.0, 1.0]],
        dtype=np.float64,
    )


def euler_pitch_degrees(rvec: np.ndarray) -> float:
    """Convert solvePnP's rotation vector to the X-axis Euler angle (pitch)."""
    rotation, _ = cv2.Rodrigues(rvec)
    sy = math.sqrt(rotation[0, 0] ** 2 + rotation[1, 0] ** 2)
    # The normal case is expected for a front-facing camera; keep a singular
    # fallback to avoid an unstable value close to gimbal lock.
    if sy >= 1e-6:
        pitch = math.atan2(rotation[2, 1], rotation[2, 2])
    else:
        pitch = math.atan2(-rotation[1, 2], rotation[1, 1])
    return math.degrees(pitch)


def estimate_head_pose(landmarks, width: int, height: int) -> Optional[HeadPose]:
    """Map six MediaPipe points into solvePnP image coordinates and solve pose."""
    image_points = np.array(
        [
            (landmarks[LANDMARKS["nose"]].x * width, landmarks[LANDMARKS["nose"]].y * height),
            (landmarks[LANDMARKS["chin"]].x * width, landmarks[LANDMARKS["chin"]].y * height),
            (landmarks[LANDMARKS["left_eye_outer"]].x * width, landmarks[LANDMARKS["left_eye_outer"]].y * height),
            (landmarks[LANDMARKS["right_eye_outer"]].x * width, landmarks[LANDMARKS["right_eye_outer"]].y * height),
            (landmarks[LANDMARKS["left_mouth"]].x * width, landmarks[LANDMARKS["left_mouth"]].y * height),
            (landmarks[LANDMARKS["right_mouth"]].x * width, landmarks[LANDMARKS["right_mouth"]].y * height),
        ],
        dtype=np.float64,
    )
    success, rvec, tvec = cv2.solvePnP(
        MODEL_POINTS,
        image_points,
        camera_matrix(width, height),
        np.zeros((4, 1), dtype=np.float64),
        flags=cv2.SOLVEPNP_ITERATIVE,
    )
    if not success:
        return None
    return HeadPose(euler_pitch_degrees(rvec), rvec, tvec)


def draw_hud(frame: np.ndarray, title: str, detail: str, danger: bool) -> None:
    """Draw a high-contrast safety HUD without affecting pose calculations."""
    h, w = frame.shape[:2]
    colour = (20, 20, 230) if danger else (45, 205, 100)
    cv2.rectangle(frame, (0, 0), (w, 84), colour, -1)
    cv2.putText(frame, title, (18, 35), cv2.FONT_HERSHEY_DUPLEX, 0.72, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.putText(frame, detail, (18, 66), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA)


def main() -> None:
    # Tune this after gathering upright reference frames. With the default sign
    # convention, baseline_pitch - current_pitch >= 15 means the head is down.
    down_threshold_degrees = 15.0
    required_down_seconds = 2.0
    calibration_seconds = 1.5

    cap = cv2.VideoCapture(0)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    cap.set(cv2.CAP_PROP_FPS, 30)
    if not cap.isOpened():
        raise RuntimeError("Cannot open camera 0. Check camera permissions or choose another source.")

    speech = SpeechWorker()
    mp_face_mesh = mp.solutions.face_mesh
    calibration_samples: list[float] = []
    calibration_started = time.monotonic()
    baseline_pitch: Optional[float] = None
    head_down_started: Optional[float] = None
    alert_active = False
    fps_started = time.monotonic()
    frames = 0
    fps = 0.0

    # refine_landmarks=False avoids the extra iris model; pose needs only six
    # broad facial points and therefore stays lightweight on edge hardware.
    with mp_face_mesh.FaceMesh(
        static_image_mode=False,
        max_num_faces=1,
        refine_landmarks=False,
        min_detection_confidence=0.55,
        min_tracking_confidence=0.55,
    ) as face_mesh:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            frame = cv2.flip(frame, 1)
            height, width = frame.shape[:2]
            result = face_mesh.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            now = time.monotonic()
            frames += 1
            if now - fps_started >= 0.8:
                fps = frames / (now - fps_started)
                frames = 0
                fps_started = now

            if not result.multi_face_landmarks:
                head_down_started = None
                alert_active = False
                draw_hud(frame, "FACE POSE UNAVAILABLE", "Keep face outline visible to the local safety monitor", False)
                cv2.putText(frame, f"FPS {fps:.1f}", (18, height - 18), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (220, 220, 220), 1)
                cv2.imshow("Head Pose Drowsiness Monitor", frame)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break
                continue

            pose = estimate_head_pose(result.multi_face_landmarks[0].landmark, width, height)
            if pose is None:
                continue

            if baseline_pitch is None:
                calibration_samples.append(pose.pitch_degrees)
                remaining = max(0.0, calibration_seconds - (now - calibration_started))
                if remaining <= 0.0 and calibration_samples:
                    baseline_pitch = float(np.median(calibration_samples))
                draw_hud(frame, "CALIBRATING UPRIGHT HEAD POSE", f"Look straight ahead  |  {remaining:.1f}s", False)
            else:
                # Normalized HPR: default camera convention treats a more
                # negative pitch than baseline as a downward nod. If a camera
                # mounts upside down, reverse this one subtraction direction.
                downward_degrees = baseline_pitch - pose.pitch_degrees
                head_down = downward_degrees >= down_threshold_degrees
                if head_down:
                    if head_down_started is None:
                        head_down_started = now
                    held = now - head_down_started
                    if held >= required_down_seconds:
                        if not alert_active:
                            alert_active = True
                            threading.Thread(target=play_chime, daemon=True).start()
                            speech.say_once("Warning: Drowsiness Detected! Please keep your head up.")
                        draw_hud(frame, "DROWSINESS ALERT: HEAD NOD DETECTED", f"Head down {held:.1f}s | normalized pitch {downward_degrees:+.1f} deg", True)
                    else:
                        draw_hud(frame, "HEAD DOWN — VERIFYING", f"Hold {held:.1f}/{required_down_seconds:.1f}s | normalized pitch {downward_degrees:+.1f} deg", False)
                else:
                    # Return to upright immediately cancels the duration timer
                    # and clears the red HUD without any driver interaction.
                    head_down_started = None
                    alert_active = False
                    draw_hud(frame, "HEAD POSE NOMINAL", f"normalized pitch {downward_degrees:+.1f} deg | threshold {down_threshold_degrees:.0f} deg", False)

                cv2.putText(frame, f"Raw pitch {pose.pitch_degrees:+.1f} deg", (18, 112), cv2.FONT_HERSHEY_SIMPLEX, 0.58, (230, 230, 230), 1, cv2.LINE_AA)

            cv2.putText(frame, f"LOCAL HPR / solvePnP  |  FPS {fps:.1f}", (18, height - 18), cv2.FONT_HERSHEY_SIMPLEX, 0.54, (220, 220, 220), 1, cv2.LINE_AA)
            cv2.imshow("Head Pose Drowsiness Monitor", frame)
            if cv2.waitKey(1) & 0xFF == ord("q"):
                break

    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
