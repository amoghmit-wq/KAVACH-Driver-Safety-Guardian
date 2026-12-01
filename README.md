# KAVACH-Driver-Safety-Guardian
**A browser-based driver-safety cockpit prototype, accompanied by a concept document for a future native, offline-first Android safety system.**

Kavach brings driver monitoring, forward-collision risk cues, weather-aware guidance, road-hazard proximity, crash-state handling, and emergency medical information into one dashboard. The supplied PDF expands this into a proposed native Android architecture with offline dead reckoning and GSM SOS. **The PDF describes the target design; the current code does not implement every proposed subsystem.** This is an experimental prototype, not a certified ADAS product, medical device, or emergency-dispatch service.

## Contents

- [Highlights](#highlights)
- [What is implemented](#what-is-implemented)
- [What makes Kavach distinctive](#what-makes-kavach-distinctive)
- [Concept PDF: intended production architecture](#concept-pdf-intended-production-architecture)
- [Current implementation vs. target design](#current-implementation-vs-target-design)
- [Target model and runtime requirements](#target-model-and-runtime-requirements)
- [Business model and impact hypothesis](#business-model-and-impact-hypothesis)
- [Architecture and data flow](#architecture-and-data-flow)
- [Technology stack](#technology-stack)
- [System requirements](#system-requirements)
- [Run the web prototype](#run-the-web-prototype)
- [Run the standalone demo](#run-the-standalone-demo)
- [Optional Python head-pose detector](#optional-python-head-pose-detector)
- [Permissions and external services](#permissions-and-external-services)
- [Privacy and security](#privacy-and-security)
- [Validation status](#validation-status)
- [Known limitations](#known-limitations)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Roadmap before real-world use](#roadmap-before-real-world-use)

## Highlights

- **Three-stage safety flow:** pre-accident monitoring → impact response → post-accident SOS/medical handover.
- **On-device driver vision:** MediaPipe Face Landmarker runs in the browser, preferring GPU and falling back to CPU when available.
- **Multiple attention signals:** eye aspect ratio (EAR), sustained gaze-away, and calibrated head-down posture use separate timers.
- **Weather-aware risk envelope:** live weather can be requested from GPS coordinates, or a weather preset can be selected for a demo.
- **Crash-to-SOS experience:** device-motion sensing and an explicit demo trigger feed a coordinated state machine and a 15-second countdown.
- **Bilingual interaction:** English/Hindi interface and safety prompts, synthesized audio alerts, and voice-based SOS cancellation where supported.
- **Emergency Medical QR:** a local medical/contact profile can be presented as a QR-based responder screen.
- **Evidence Vault demonstration:** up to 10 recent road-camera frames are held in a volatile in-memory buffer and can be preserved in the local UI state after a simulated/detected incident.
- **Active/Passive modes:** camera-heavy processing can be paused in Passive mode while lighter safety logic remains available.
- **Standalone HTML demo:** `KAVACH_STANDALONE.html` provides a single-file browser demonstration in addition to the full React source.

## What is implemented

| Feature | Current prototype behavior | Important boundary |
|---|---|---|
| Driver enrollment / emergency profile | Captures driver identity, vehicle details, medical information, and emergency contacts; stores the profile in browser `localStorage`. | Data is local to that browser profile and is not encrypted by the app. |
| DriverCam | Requests a front-facing camera stream, displays facial landmarks, and loads the MediaPipe Face Landmarker model. Requests a nominal 640×480 stream. | Requires camera permission and a compatible browser; performance depends on lighting, camera placement, and hardware. |
| Eye-closure / drowsiness | Calculates EAR and starts a timer when the eye-closure threshold is crossed; sustained closure triggers visual and audio warnings. | A heuristic safety cue, not a medical diagnosis. |
| Gaze-away / distraction | Uses facial landmark geometry to detect sustained face offset and show an “Eyes on Road” warning. | Face direction is a proxy for attention, not proof of where the driver is looking. |
| Head-nod detection | Establishes an upright baseline and monitors sustained downward head-pose change independently of EAR. | Requires a visible, trackable face and calibration. |
| Forward Collision Warning (FCW) | Shows Safe/Caution/Critical states using a prototype time-to-collision (TTC) envelope, distance/speed controls, and a sudden-cut-in simulation. | Not calibrated vehicle ranging, automatic braking, or a production ADAS perception stack. |
| Weather risk adaptation | Supports manual demo presets and live Open-Meteo current-weather lookup when location is available. Weather changes the prototype's FCW sensitivity, blackspot radii, and EAR threshold. | Advisory calculations and presets require road/weather-specific validation before practical use. |
| Blackspot awareness | Computes distance to bundled sample locations using the Haversine formula; provides warning/critical proximity states and simulation controls. | Bundled Bengaluru-area points are illustrative prototype data, not an authoritative or complete crash database. |
| G-force / crash trigger | Uses browser device-motion data where available and provides a clear impact simulation control. The current code uses a nominal 4G threshold and duplicate-event latch. | A browser accelerometer is not a calibrated automotive crash sensor; false positives/negatives are possible. |
| SOS countdown | Moves the shared state into the crash/SOS flow, shows a **15-second** countdown, plays alert sounds, and permits manual cancellation or manual dispatch state. | “Dispatch” is a local prototype state; it does not contact emergency services. |
| Hands-free SOS cancellation | Uses browser speech recognition where available; supports English, Hindi, and common Hinglish cancellation phrases. | Browser support, microphone permission, speech accuracy, and network behavior vary. A visible manual control remains available. |
| Emergency Medical QR | Creates a QR/responder view from the locally stored medical profile, with a visible end-alert action. | It is not an operating-system lock screen, secure medical credential, or remote responder link. Anyone who scans the QR may see its encoded information. |
| Fleet map / location | Uses browser geolocation when permitted and presents map/location context during the response flow. | Location can be unavailable or inaccurate; map rendering requires configured map access. |
| Alert log | Keeps timestamped informational, warning, and critical events in the current app session. | Not a durable, server-side audit log. |
| Evidence Vault | Buffers up to 10 recent road-camera frames for up to 10 seconds in memory; preserves available frames in local app state on an incident. | No durable evidence upload, cloud storage, or production number-plate recognition is implemented. |
| Passive Drive / Smart DND demo | Demonstrates speed-triggered driving mode, simulated DND/auto-reply behavior, and a critical-contact/two-call override scenario. | A browser cannot actually control phone calls, SMS, or Android system Do Not Disturb. |
| Automatic Active/Passive mode | Uses available camera, motion, battery, proximity/light signals and diagnostic controls to choose a monitoring mode. | Proximity/light APIs are not broadly supported; background browser tabs may be suspended. |
| Language and sound controls | English/Hindi UI, browser speech synthesis, Web Audio alert tones, and mute control. | Available voices and speech behavior are OS/browser dependent. |

## What makes Kavach distinctive

1. **One coordinated safety state machine.** Driver vision, FCW, weather, blackspots, motion, alert history, and SOS all feed a shared state hook rather than acting as isolated demo cards.
2. **Redundant driver-attention cues.** EAR, gaze-away, and head-nod detection have separate timers, so one signal can still warn when another is unreliable.
3. **Weather changes the safety envelope.** Weather presets affect multiple modules rather than merely changing a weather icon.
4. **A graduated emergency experience.** An impact signal leads to an alarm and a 15-second opportunity to cancel, then exposes a QR responder view if the countdown expires.
5. **Voice cancellation plus a manual fallback.** Spoken reassurance is supported where the browser allows it, but the visible “I’m Okay” action remains available.
6. **Privacy-oriented local processing.** Facial landmark inference runs in the browser, and profile data is stored locally rather than in a Kavach application backend. This does not mean the whole app is offline: model assets, weather, maps, fonts, and any configured analytics can require network access.
7. **A pitch-friendly standalone build.** The single HTML demo makes the main flows easier to present without first setting up the full development stack.

## Architecture and data flow

```text
Driver enrollment
      │
      ▼
Local emergency profile ──► Welcome / language / sound setup
      │
      ▼
Kavach cockpit ── shared React state (useKavach)
      │
      ├── DriverCam ── MediaPipe Face Landmarker ── EAR / gaze / head pose
      ├── FCW ── TTC risk envelope / cut-in demo
      ├── Weather ── Open-Meteo + manual presets ── adaptive thresholds
      ├── Blackspots ── GPS or demo coordinates ── Haversine distance
      ├── Active/Passive mode ── browser sensor availability
      ├── Evidence Vault ── short-lived in-memory frame buffer
      └── Device motion / impact simulation
                    │
                    ▼
             Mid-accident state
                    │
                    ▼
       15-second SOS countdown + voice listener
              ┌─────┴─────┐
              ▼           ▼
         Cancel SOS    Countdown expires
              │           │
              ▼           ▼
        Resume state   Local “dispatched” state
                          │
                          ▼
                 Emergency Medical QR / map / log
```

### Application layers

- **Frontend:** React 19 + TypeScript, Vite, Tailwind CSS, Wouter routing, and reusable Radix/shadcn-style UI components.
- **Driver vision:** `@mediapipe/tasks-vision` **0.10.3**, a version-pinned WASM runtime, and the Google-hosted Face Landmarker `.task` model.
- **Shared safety logic:** `client/src/hooks/useKavach.ts` coordinates phases, mode, sensor state, alert timers, weather, evidence, and SOS.
- **Browser services:** `getUserMedia`, Geolocation, Device Motion, Web Audio, Speech Synthesis, and optional Web Speech Recognition.
- **Weather:** Open-Meteo current-weather endpoint.
- **Maps:** Google Maps JavaScript API loaded through the configured maps proxy.
- **Server:** a small Express server serves the built static frontend. It does **not** implement a backend dispatch API, database, authentication service, or cloud evidence store.
- **Optional Python utility:** a separate OpenCV + MediaPipe Face Mesh head-pose detector. It is not required to run the React web app.

## Concept PDF: intended production architecture

The accompanying **Kavach_Complete_Compressed.pdf** describes a broader, native smartphone safety system. It is the product vision and target architecture; it should not be read as proof that every component is present in this ZIP. The current ZIP is primarily a React/TypeScript browser prototype, plus a standalone HTML demo and an optional Python webcam utility.

### Problem framing in the PDF

The concept document frames Kavach around four gaps in road safety in India:

1. **Hardware cost:** conventional ADAS and telematics may require dedicated dashcams or OBD-II devices.
2. **Connectivity gaps:** cloud-dependent systems may lose functionality in tunnels, remote highways, and mobile-network dead zones.
3. **Emergency notification:** an accident may leave a driver unable to request help, especially when data connectivity is unavailable.
4. **Economic and social impact:** road crashes affect families, public services, fleets, insurers, and productivity.

The PDF cites more than **5.13 lakh road accidents and 1,83,382 fatalities in India in 2025**, and an estimated road-crash economic cost of roughly **3% of GDP**. These are figures stated by the supplied concept document, not independently verified in this README. Verify the relevant MoRTH report and the methodology/year behind the GDP estimate before using them in a public pitch, grant, or publication.

### Five-layer target architecture described by the PDF

| Layer | Target design in the PDF | Status in this repository |
|---|---|---|
| 1. Sensor and Hardware Abstraction Layer (HAL) | Front camera for driver monitoring, rear camera for FCW, ambient-light sensor, 50 Hz accelerometer/gyroscope, GNSS/GPS/NavIC. | The browser prototype uses browser camera, geolocation, and device-motion APIs where available. It does not provide a native HAL or guaranteed 50 Hz sensor polling. |
| 2. Automation and calibration | Phone pitch-angle gate, ambient-light threshold, zero-velocity sensor-axis calibration. | The web app has automatic-mode diagnostics and available browser sensor signals. Native calibration and the PDF's Eigen/matrix alignment workflow are not implemented as described. |
| 3A. Active vision / ADAS | TFLite/OpenCV/MediaPipe driver monitoring, EAR, SolvePnP head yaw, INT8 YOLOv8-Nano FCW, nominal 15 FPS, traffic-noise suppression below 20 km/h. | MediaPipe Face Landmarker is integrated for browser driver monitoring. FCW currently uses a prototype risk envelope and a camera contour fallback, not a validated YOLOv8-Nano vehicle detector. Native TFLite delegates and vehicle-speed-based audio suppression are not established as production capabilities. |
| 3B. Passive telemetry | Camera shutdown, 50 Hz IMU filtering, continuous impact monitoring, offline SQLite R-Tree blackspot lookup, weather/friction risk, safety score. | The browser prototype has Active/Passive mode concepts, motion-based impact handling, weather adaptation, sample blackspots, and alert history. It does not implement the PDF's complete C++/SQLite offline telemetry pipeline or a validated 0–100 driving score. |
| 4. Intelligent Dead Reckoning (IDR) | HDOP-triggered GNSS fallback, 1D-CNN IMU denoising, LSTM forward-speed prediction trained on IO-VNBD, non-holonomic constraints, HMM map matching against offline OpenStreetMap vector tiles. | **Design target only.** The supplied browser source does not contain this complete IDR engine, its trained models, the IO-VNBD training pipeline, or the offline map-matching system. |
| 5. Output and emergency action | Audio alerts, encrypted crash-video ring buffer, native Android SMS through `SmsManager`, 10-second countdown, emergency number 112. | The browser prototype has audio alerts, a 15-second local SOS countdown, a short in-memory evidence demo, and an Emergency Medical QR. It does not send SMS to 112 or contact emergency services. |

### Target operating flow in the PDF

1. Read device sensors and estimate phone pitch and ambient luminance.
2. Choose Active Vision or Passive Telemetry mode.
3. In Active mode, run driver monitoring and FCW; suppress loud alerts in slow traffic according to the target rules.
4. Monitor GNSS quality. If HDOP exceeds 4.0 or GNSS is lost, switch to the proposed IDR engine.
5. Monitor impact signals. If the target impact threshold is exceeded, sound an alarm, preserve the evidence window, and begin a 10-second countdown.
6. If the countdown is not cancelled, the intended native app sends an SMS with coordinates through Android's telephony APIs.

These steps describe the PDF's intended design, not the current browser app's verified end-to-end behavior.

## Current implementation vs. target design

Use this table when presenting the prototype so the demonstrated capabilities are not confused with planned native functionality.

| Capability | Present in the supplied prototype | Described as a target in the PDF |
|---|---|---|
| Driver fatigue monitoring | Browser MediaPipe landmarks and EAR-based warnings; gaze/head-pose cues and explicit demo fallbacks. | Native CameraX/TFLite/OpenCV pipeline, 15 FPS, EAR threshold and SolvePnP yaw thresholds. |
| Forward collision warning | Simulated distance/speed/TTC risk envelope; camera contour-based prototype fallback. | INT8 YOLOv8-Nano vehicle detection and bounding-box expansion-based TTC. |
| Impact detection | Browser Device Motion when supported, a 4G threshold, duplicate-event latch, and a simulation control. | Native 50 Hz accelerometer/gyroscope processing with C++ low-pass filtering and sensor-hub/foreground-service support. |
| SOS | Local 15-second countdown, voice cancellation where supported, and local response state. | 10-second countdown followed by native Android `SmsManager` SMS to 112 over cellular service. |
| Crash evidence | Up to 10 frames retained in a short-lived in-memory demo buffer. | 15-second/225-frame RAM ring buffer, with 7.5 seconds before and after impact, followed by AES-256 encrypted flash storage. |
| Offline blackspots | Illustrative locations and prototype proximity logic; map/network integration may be used. | Pre-bundled SQLite R-Tree database and offline geofencing within 300 m. |
| Navigation in GNSS dead zones | No complete dead-reckoning implementation. | CNN denoising, LSTM speed inference, non-holonomic constraints, HMM matching, and offline OSM vector tiles. |
| Safety score / fleet analytics | Session alert log and UI demonstrations. | On-device 0–100 safety score, store-and-forward fleet telemetry, fleet dashboard, and insurer API. |
| Thermal adaptation | No verified native thermal-sensor policy equivalent to the PDF's proposal. | Reduce vision from 15 FPS to 5 FPS above 40°C and switch to Passive mode if overheating persists. |
| Background reliability | Browser lifecycle and background-tab limitations apply. | Android foreground services and low-power Sensor Hub integration. |

### Important implementation boundary

The PDF uses terms such as **“100% offline,” “0 ms latency,” “tamper-proof,” “sub-1 ms,”** and **“100% free.”** Treat these as design goals or presentation claims from the concept document, not measured results of this repository. The current browser app fetches MediaPipe assets and can call weather, map, font, and optional analytics services. Browser timers and sensors are also not guaranteed to run continuously when a tab is backgrounded or the device suspends it.

A genuinely offline native release would need bundled model files and map data, local database migrations, explicit network-off testing, and verification that every required feature works without connectivity. “Tamper-proof” evidence would require a defined threat model, secure key management, integrity checks, and independent testing; encryption alone does not make evidence tamper-proof.

## Target model and runtime requirements

The supplied PDF specifies workload rates and model families for the **proposed native Android implementation**, but it does **not** give measured RAM, CPU-core, storage, model-size, battery, or thermal benchmarks. Do not quote a precise RAM/CPU requirement as if it were established by these materials.

### Target workload stated in the PDF

| Component | Target specified by the PDF | Notes |
|---|---|---|
| Driver-monitoring vision | MediaPipe / TFLite / OpenCV; nominal 15 FPS; EAR check below 0.2; eye closure longer than 1.5 seconds; yaw beyond ±25° for more than 2 seconds. | These are design thresholds. The current browser code has its own implementation details and timers; do not assume they exactly match the PDF. |
| Forward collision warning | INT8-quantized YOLOv8-Nano on local GPU/NPU delegates; TTC calculated as distance divided by relative speed; alert below 2.5 seconds. | Requires an actual compatible detector, calibrated distance/relative-speed estimation, and target-device benchmarking. |
| IMU acquisition | Accelerometer and gyroscope at 50 Hz. | Browser sensor APIs do not guarantee this rate. |
| Impact detection | Trigger above 4G, approximately 39.2 m/s². | A threshold alone is not a validated crash classifier; vehicle/device mounting and sensor calibration matter. |
| Offline navigation | 1D-CNN IMU noise filter, LSTM speed predictor trained on IO-VNBD, HMM map matcher, offline OSM `.mvt` tiles. | PDF design requirement; trained model artifacts and the complete pipeline are not supplied as a working feature in this ZIP. |
| Evidence buffer | 15 seconds / 225 frames at 15 FPS; retain 7.5 seconds before and after impact; AES-256 encryption on disk. | The current browser prototype instead uses up to 10 frames and a 10-second in-memory retention window. |
| Blackspot lookup | Offline SQLite R-Tree and a 300 m geofence radius. | The browser version uses illustrative sample points and is not the PDF's offline SQLite implementation. |
| Thermal response | Above 40°C, reduce vision processing from 15 FPS to 5 FPS; if heat persists, switch to Passive mode. | Requires native thermal telemetry and device-specific validation. |

### RAM and CPU: what can responsibly be stated

- **Current web prototype:** MediaPipe Face Landmarker runs in the browser, attempts the GPU delegate first, and falls back to CPU if GPU initialization fails. Actual CPU and RAM usage depend on the device, browser, camera stream, and other running applications.
- **Proposed native app:** the PDF calls for concurrent camera inference, 50 Hz sensor processing, offline maps/database, and possible CNN/LSTM inference. These workloads need a device benchmark; the PDF does not provide enough information to calculate a defensible minimum RAM or CPU core count.
- **Dedicated GPU/NPU:** the PDF's YOLOv8-Nano target expects GPU/NPU delegates where available. The current browser's MediaPipe face engine can fall back to CPU, but this does not prove that the proposed FCW or IDR pipeline will meet its targets on CPU-only phones.
- **Storage:** the PDF describes offline map tiles, a blackspot database, model assets, and encrypted incident evidence but gives no total storage budget. Estimate this only after choosing geographic map coverage and packaging the actual models/data.
- **Battery and heat:** “saves 70% battery” and the thermal thresholds are claims/design targets in the PDF, not measurements from the current web prototype. Measure power draw and device temperature over representative drive-length sessions.

### Benchmark checklist before publishing requirements

Record these on representative low-, mid-, and high-range Android devices:

1. Clean install size and downloaded model/map size.
2. Cold-start time, model initialization time, and memory peak.
3. Average and peak CPU use in Active and Passive modes.
4. Sustained FPS and end-to-end warning latency.
5. Battery drain per hour and device temperature in direct sunlight and normal cabin conditions.
6. Behavior with camera/microphone/location permissions denied, GNSS lost, cellular data off, and app backgrounded.
7. False-positive and false-negative rates under varied lighting, eyewear, road types, phone mounts, and crash-like non-crash events.

Publish the tested phone model, Android version, test duration, ambient conditions, and measurement method alongside every benchmark.

## Business model and impact hypothesis

The concept PDF proposes the following business model. These are **commercial hypotheses**, not existing product capabilities, customer commitments, or validated pricing.

| Proposed segment | Proposal in the PDF | Product work still needed |
|---|---|---|
| B2C public app | Free consumer tier with driver monitoring, ADAS, dead reckoning, evidence vault, and SOS. | Native app, tested offline behavior, real emergency workflow, release/security review, and support model. |
| B2B fleet SaaS | Indicative ₹299 per vehicle/month; driver fatigue and hard-braking analytics; store-and-forward sync and a fleet dashboard. | Consent-based telemetry, backend, authentication, fleet management UI, secure sync, data retention controls, and operational support. |
| Insurance telematics / UBI | Indicative ₹50–₹100 per policy/year for safety-score data and insurance use cases. | Validated score, actuarial review, fairness assessment, insurer integration, transparent consent, and a legally reviewed data-sharing model. |
| Road-quality insights | Aggregate vibration data into pothole/road-quality heatmaps for relevant agencies. | Data quality controls, privacy-preserving aggregation, map/road-segment matching, provenance, and agency partnerships. |

The PDF also presents an 88–92% gross-margin estimate and describes potential national, societal, fleet, and insurance benefits. No cost model, market study, pilot result, or independently validated impact evaluation is included in the source ZIP/PDF, so these figures should be presented as projections until substantiated.

## Technology stack

| Area | Technology |
|---|---|
| UI | React 19, TypeScript, Tailwind CSS |
| Build/dev server | Vite 7, esbuild |
| Package manager | pnpm (project metadata pins pnpm 10.4.1) |
| Routing | Wouter |
| Vision in browser | MediaPipe Tasks Vision 0.10.3, WASM, Face Landmarker |
| Charts / icons / motion | Recharts, Lucide React, Framer Motion |
| Forms / validation | React Hook Form, Zod |
| HTTP/server | Express 4, Node.js |
| Maps/weather | Google Maps integration, Open-Meteo |
| Optional standalone detector | Python, OpenCV, MediaPipe, NumPy, pyttsx3 |

## System requirements

The repository does **not** contain a benchmark report for CPU utilization, peak RAM, FPS, or inference latency. The figures below are practical **planning recommendations**, not measured model requirements or guarantees.

### Recommended for the browser prototype

| Resource | Minimum for trying the dashboard | Recommended for camera-based demos |
|---|---|---|
| CPU | 2 modern CPU cores | 4 modern cores or better |
| RAM | 4 GB system RAM (OS and browser included) | 8 GB system RAM; 16 GB is more comfortable for development tools plus the browser |
| GPU | Not required | Hardware acceleration / a supported GPU may improve inference smoothness |
| Storage | About 1 GB free for source, dependencies, and build cache | 2–3 GB free to allow dependencies, caches, and builds |
| Display | 1280×720 or similar | 1920×1080 recommended for presenting the cockpit |
| Network | Required for first install and remote assets/services | Stable connection for MediaPipe assets, maps, live weather, fonts, and optional analytics |
| Camera | Optional for dashboard-only/simulated flows | Front-facing webcam for live DriverCam testing |
| Microphone | Optional | Needed for voice-cancellation testing where browser recognition is supported |
| Location / motion sensors | Optional; demo controls are available | Needed to test live geolocation and device-motion paths |

**CPU/RAM interpretation:** MediaPipe runs inside the browser and can use a GPU delegate or CPU fallback. There is no separate model server and no local LLM. Actual CPU and memory usage vary with browser, device, GPU delegate, camera frame rate, other open tabs, and whether Active or Passive mode is selected. Profile on the target device before making performance claims.

### Development environment

- 64-bit Windows, macOS, or Linux.
- Node.js **20.19+ or 22.12+** recommended for Vite 7.
- pnpm **10.x** (the package metadata specifies 10.4.1).
- A modern browser; current Chrome or Edge is recommended for the broadest practical testing of the browser APIs used here.
- Use `localhost` or HTTPS for reliable camera/location permission behavior. Some APIs are restricted on insecure origins.

### Optional Python detector requirements

- Python 3.10–3.12 is a reasonable starting point; confirm package wheel availability for your OS/Python version.
- Webcam accessible as camera device `0`.
- Install the four packages listed by the script: `opencv-python`, `mediapipe`, `numpy`, and `pyttsx3`.
- A CPU is sufficient for this separate demo; a dedicated GPU is not required by the script.
- The script requests a 640×480 camera stream and targets 30 FPS, but achieved FPS depends on hardware and lighting.

## Run the web prototype

From the `kavach/` project directory:

### 1. Install dependencies

```bash
corepack enable
corepack prepare pnpm@10.4.1 --activate
pnpm install
```

If pnpm is already installed, `pnpm install` is sufficient.

### 2. Start the development server

```bash
pnpm dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### 3. Type-check and build

```bash
pnpm check
pnpm build
```

### 4. Run the production build locally

```bash
pnpm start
```

The production server uses `PORT` if set, otherwise port `3000`. Run `pnpm build` first.

### Optional environment configuration

Create a local `.env.local` file in the project root as needed. Do not commit it.

```dotenv
# Maps are loaded through the configured proxy; configure valid credentials
# and restrictions for your own deployment.
VITE_FRONTEND_FORGE_API_URL=
VITE_FRONTEND_FORGE_API_KEY=

# Optional analytics script in client/index.html
VITE_ANALYTICS_ENDPOINT=
VITE_ANALYTICS_WEBSITE_ID=
```

Maps will not initialize successfully without valid map configuration and network access. Keep browser-exposed API keys restricted by origin, API, and quota; frontend variables are bundled into client code and must not be treated as server-side secrets. The app can still be explored through non-map and simulation flows when a service is unavailable.

## Run the standalone demo

The archive includes `KAVACH_STANDALONE.html`, a self-contained browser demo.

1. Open it in a modern browser, or serve it from localhost if local-file permissions prevent camera or sensor access.
2. Use the dashboard controls to explore the demo flows.
3. Grant camera, microphone, location, or motion permissions only when you intend to test the corresponding live feature.
4. Use the clearly labelled simulation controls for a repeatable presentation.

The standalone file is useful for a quick pitch. Use the React source for development and deeper code changes.

## Optional Python head-pose detector

This script is separate from the web app and is not needed by `pnpm dev`.

```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

python -m pip install --upgrade pip
python -m pip install opencv-python mediapipe numpy pyttsx3
python head_pose_drowsiness_detector.py
```

The script opens the default webcam, calibrates an upright head-pose baseline for about 1.5 seconds, and raises an alert when the head remains approximately 15° below that baseline for 2 seconds. Press **q** in the camera window to quit. If text-to-speech is unavailable, the visual HUD and best-effort alert tone may still work.

## Permissions and external services

| Capability | Why it is used | If unavailable |
|---|---|---|
| Camera | DriverCam facial landmarks; road-camera frames for the Evidence Vault | The app shows a blocked/unavailable state; use simulation controls. |
| Microphone / speech recognition | Hands-free SOS cancellation | Countdown continues; use the visible manual cancellation control. |
| Geolocation | Live weather lookup, blackspot proximity, and map context | Use demo controls; location-dependent results are unavailable or simulated. |
| Device motion | G-force/impact signal and motion-aware mode | Use the impact simulator; live crash sensing is unavailable. |
| Battery / proximity / ambient light | Optional Active/Passive mode context | The mode logic falls back to available signals and diagnostic controls. |
| Internet | Initial dependency installation, MediaPipe WASM/model download, maps, live weather, fonts, optional analytics | Core UI and local simulations may still work, but remote assets or integrations can fail. |

The code makes external requests to download the MediaPipe WASM/model assets, fetch live weather from Open-Meteo when requested, load map resources through the configured proxy, and load web fonts. The HTML also includes an optional analytics script configured through environment variables. Review these integrations and their privacy implications before deployment.

## Privacy and security

- **Profile storage:** the medical and emergency profile is saved in browser `localStorage`. Anyone with access to the unlocked browser profile may be able to read it. Clearing site data removes it.
- **Camera processing:** the React vision engine processes face landmarks in the browser; the prototype does not send the camera feed to a Kavach application backend. Evidence frames can remain briefly in volatile in-memory state.
- **QR exposure:** the Emergency Medical QR encodes personal/medical details. Treat it as public information while displayed and only use synthetic data in demos.
- **Location:** when live weather is enabled, coordinates are included in the Open-Meteo request. Map services may also process map/location requests.
- **No real dispatch:** the local “dispatched” state does not send an SOS to police, ambulance services, fleet operators, or emergency contacts.
- **Credentials:** inspect `.project-config.json` before sharing this archive. The supplied project configuration contains credential-like values. Rotate/revoke any exposed keys, remove secrets from version control, and use environment variables with appropriate restrictions before publishing or deploying.
- **Consent:** use explicit, informed consent for camera, location, microphone, medical data, and any future collection or transmission of incident evidence.

## Validation status

The source package includes validation notes for the standalone demo, camera permission fallback, manual drowsiness controls, continuous-vision simulation, MediaPipe initialization, and FCW simulation. Those notes document successful UI/simulation checks, but they do **not** establish safety performance in real driving.

Known validation boundaries from the included notes:

- The validation browser did not have a usable camera stream; live landmark quality, FPS, and inference latency still need testing on a camera-enabled device.
- FCW Safe/Caution/Critical behavior was checked using deterministic simulated distance/speed and cut-in cases. The live road-ahead path is explicitly a prototype contour-based fallback.
- The standalone SOS cancellation path was smoke-tested; browser-specific camera, microphone, geolocation, and speech-recognition behavior still depends on permissions and device support.
- No controlled-impact testing, independent accuracy study, false-positive/negative study, or functional-safety certification is included.

Before making performance claims, measure cold-start download time, peak RAM, average/peak CPU, FPS, end-to-end alert latency, and behavior across representative devices and lighting conditions.

## Known limitations

- Not for use as the sole safety system while driving.
- No real emergency dispatch, SMS/call integration, account system, cloud database, or durable audit log.
- Browser background execution and mobile sensor availability are not dependable enough for a production safety service.
- FCW is a simulated risk envelope, not calibrated distance measurement or braking control.
- Crash sensing uses browser motion signals and a prototype threshold; it is not validated crash detection.
- Blackspot points are illustrative and must be replaced with a sourced, maintained road-hazard dataset.
- Medical data is not encrypted by the app; QR payloads are not signed, encrypted, or revocable.
- Smart DND, call handling, and auto-replies are simulations, not OS-level controls.
- There is no supplied benchmark for RAM, CPU, FPS, or latency.

## Project structure

```text
kavach/
├── client/
│   ├── index.html
│   └── src/
│       ├── pages/Home.tsx             # Main cockpit and module wiring
│       ├── hooks/useKavach.ts         # Shared safety state and event logic
│       ├── components/                # DriverCam, FCW, SOS, QR, maps, etc.
│       ├── lib/
│       │   ├── faceEngine.ts          # Browser MediaPipe initialization
│       │   ├── medicalId.ts           # Local profile and QR/vCard data
│       │   ├── liveWeather.ts         # Weather mapping/adaptation
│       │   ├── blackspots.ts          # Sample locations and proximity math
│       │   ├── sounds.ts              # Web Audio and speech alert helpers
│       │   └── i18n.ts                # English/Hindi translations
│       └── index.css
├── server/index.ts                    # Static Express server
├── shared/                            # Shared constants
├── head_pose_drowsiness_detector.py   # Optional Python webcam utility
├── KAVACH_PROTOTYPE_WORKING_GUIDE.md  # Longer internal working guide
├── *_validation.md                    # Prototype validation notes
├── package.json
└── pnpm-lock.yaml
```

The archive root also contains `KAVACH_STANDALONE.html` and its smoke-test notes.

## Troubleshooting

**Camera is blocked or unavailable**
- Open the app on `localhost` or HTTPS.
- Check browser site permissions and confirm another app is not using the webcam.
- Try a current Chrome/Edge build and reload after changing permissions.
- Use the manual simulation controls when no camera is available.

**MediaPipe model fails to load**
- Check internet access to the version-pinned jsDelivr WASM assets and Google-hosted `.task` model.
- Disable restrictive network filters for those assets if appropriate for your environment.
- Reload after the network is restored; the app displays a setup error rather than silently claiming live inference.

**Voice cancellation is unavailable**
- Confirm microphone permission and browser support for Web Speech Recognition.
- Keep the visible manual SOS cancellation control available; do not rely on voice recognition alone.

**Map is blank**
- Configure the maps proxy URL and API key in local environment variables.
- Check API enablement, key restrictions, quota, and network access.

**Live weather or location is unavailable**
- Grant location permission and check network access.
- Switch to Manual Demo weather for presentations.

**Python detector cannot open the camera**
- Confirm the webcam is available to desktop apps.
- If camera index `0` is wrong, change `cv2.VideoCapture(0)` to the correct device index.
- Install the Python dependencies in the same virtual environment used to run the script.

## Roadmap before real-world use

1. Build a native Android/iOS companion for lifecycle-aware sensor access and foreground monitoring.
2. Replace FCW heuristics with a validated perception/ranging stack and vehicle-specific calibration.
3. Validate driver monitoring across diverse drivers, eyewear, lighting, camera positions, and road conditions.
4. Replace sample blackspots with an authoritative, maintained dataset and document its provenance.
5. Implement authenticated, consent-based emergency-contact/dispatch infrastructure with acknowledgements, retries, and false-alarm handling.
6. Encrypt sensitive profile data, minimize the QR payload, and add access/retention/deletion controls.
7. Replace in-memory evidence handling with a reviewed consent, retention, integrity, and access policy.
8. Run device-level performance profiling and independent safety/usability testing before deployment.

## License

`package.json` declares the project as MIT-licensed. Add and review a `LICENSE` file before public redistribution if MIT is the intended license for the complete package and its assets/dependencies.

