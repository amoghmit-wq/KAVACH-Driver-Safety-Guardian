# Kavach — TTS Integration

- [x] Integrate the generated AI speech clips into the in-browser alert engine.
- [x] Speak drowsiness, forward-collision, SOS dispatch, and hazardous-weather warnings.
- [x] Prime audio during the dashboard launch gesture and verify voice alerts respect the sound control.

## Bilingual Interface

- [ ] Add a persistent Hindi/English language preference and cockpit switch.
- [ ] Translate driver-facing cockpit, alert, weather, SOS, and Emergency QR copy.
- [ ] Add Hindi spoken safety alerts and verify both language modes.

## Live Face Monitoring

- [x] Show Vision Engine Online only when both camera capture and face-analysis models are ready.

## Dispatcher Map Reliability

- [x] Identify every Google Maps script-loader invocation used by the dispatcher map.
- [x] Ensure the Google Maps JavaScript API is injected only once per page session.
- [x] Verify the dispatcher map renders without a duplicate-loader console error.

## Driver Enrollment and Emergency Profile

- [x] Build a first-use driver sign-up screen before the Kavach cockpit.
- [x] Capture driver identity, address, phone, vehicle number, blood group, allergies, medical details, and emergency contacts.
- [x] Persist the completed profile locally and populate the emergency QR with the enrolled driver information.

## Blackspot Detection and Alerts

- [x] Define a client-side blackspot dataset with risk, hazard, crash history, and coordinates.
- [x] Implement Haversine proximity monitoring through live Geolocation and a controllable pitch-mode simulator.
- [x] Trigger Kavach warning and critical blackspot alerts at 500 m and 150 m respectively.
- [x] Display the nearest blackspot distance, hazard details, geofence zones, and driver position on the map.

## Manual Drowsiness Experience

- [x] Restore the default driver-monitor image as the primary panel visual.
- [x] Restore a hold-for-two-seconds drowsiness trigger with visible hold progress.
- [x] Verify the completed hold invokes the beep and spoken drowsiness alert.

## Live Console Camera Activation

- [x] Request the driver-facing webcam from the Live Console press gesture.
- [x] Start face-model loading and face detection when the cockpit opens with camera permission.
- [x] Keep the default image and manual two-second drowsiness control as the no-camera fallback.

## Continuous Driver Vision

- [x] Keep the granted driver-facing webcam stream active while the Live Console remains open.
- [x] Surface live landmark, EAR, head-gaze, FPS, latency, and on-device processing status in the monitor.
- [x] Trigger a sustained gaze-away distraction alert alongside the existing sustained low-EAR drowsiness alert.
- [x] Preserve explicit pitch-mode controls for drowsiness, distraction, and sensitivity tuning.
- [x] Ensure the online state is driven by the live camera detection loop and informs the automatic EAR alert path.
- [x] Lock a confirmed live face scan before displaying the landmark analysis state.
- [x] Begin continuous EAR measurement immediately after the face scan locks.
- [x] Trigger the drowsiness beep and spoken alert automatically when low EAR persists past the safety threshold.

## Passive Mode and Driving DND

- [x] Model passive and active driving states using speed and stationary-duration thresholds.
- [x] Add Driving DND interception, simulated auto-replies, and a two-call critical-contact override.
- [x] Show passive-mode battery, CPU, thermal, GPS polling, and camera-throttling status.
- [x] Add pitch controls for mode, speed, incoming calls, texts, and critical-contact overrides.

## Native Mobile Path

- [x] Assess Android and iOS support for background sensing, notifications, and Driving DND behavior.
- [x] Create a native mobile project foundation for Kavach’s device-permissioned safety features.
- [x] Translate the passive-driving state machine into mobile-safe foreground and background execution paths.
- [x] Document the permissions, platform limits, and real-device validation required before release.

## Android-First Native Safety Session

- [x] Scaffold the Android-targeted Expo mobile project and Night Shift mobile cockpit shell.
- [x] Define user-consented notification-policy access, foreground-service, location, camera, and notification permission flows.
- [x] Implement the native safety-session state machine with passive, driving, DND-requested, and critical-override states.
- [x] Document the Android-specific native module boundary for actual DND policy access and background operation.

## Passive Drive Cockpit Integration

- [x] Add an activatable Passive Drive safety control to the Kavach cockpit.
- [x] Display passive, active driving, Driving DND, critical-contact, and resource-adaptation states in the web prototype.
- [x] Add pitch controls for speed, incoming call, incoming text, and critical-contact simulation.
- [x] Log passive-driving state transitions and identify browser-simulated versus Android-native operations.
- [ ] Draw live 68-point facial landmarks on the detected webcam subject.
- [ ] Display continuous eyelid opening distance and eye-aspect telemetry from live landmarks.
- [ ] Remove the manual drowsiness demo as the primary interaction and verify sustained closure triggers beep and spoken alert after two seconds.

## Forward Collision Warning Extension

- [x] Audit the existing FCW alert path, telemetry, sounds, and weather-risk inputs.
- [x] Add a rear-camera FCW session with a privacy-preserving no-camera fallback.
- [x] Implement local collision-risk estimation from tracked object size, growth rate, and simulated vehicle speed.
- [x] Add caution and critical TTC thresholds, weather-adaptive sensitivity, and Hindi/English status copy.
- [x] Add pitch controls for lead-vehicle distance, speed, and sudden cut-in simulation.
- [x] Validate visual, audible, and voice-alert behavior for safe, caution, and critical FCW states.

## Hands-Free Driver Vision

- [x] Audit camera startup, landmark processing, EAR, and alert lifecycle in the existing cockpit.
- [x] Request driver-facing camera access automatically when the enrolled cockpit mounts, with a clear permission-aware fallback.
- [x] Keep local landmark processing active and calculate continuous live EAR and eye-closure duration.
- [x] Remove manual drowsiness hold and simulation controls from the driver-monitoring experience.
- [x] Present a hands-free diagnostic widget with live EAR, eye state, closure duration, local latency, and automatic alarm recovery.
- [x] Validate live-vision startup, no-camera behavior, closure alert transition, and type safety.

## Automatic Vision Engine Repair

- [x] Trace why the automatic camera request or face-model startup remains in the offline/demo presentation.
- [x] Replace the generic offline state with explicit camera-permission, stream-ready, model-loading, and live-monitoring states.
- [x] Make automatic startup recover correctly after browser permission becomes available and prevent stale camera state.
- [x] Validate browser console, camera stream lifecycle, and face-model loading without manual activation controls.

## DriverCam Activation Edit

- [x] Inspect the unresolved visual-edit target in DriverCam and identify the intended activation action.
- [x] Apply or confirm the DriverCam activation behavior, then verify it compiles before checkpointing.

## MediaPipe Vision Engine Stabilization

- [x] Audit the current face-api runtime, local model assets, and camera processing loop for reload causes.
- [x] Install and configure version-locked MediaPipe Tasks Vision with explicit WASM and Face Landmarker model locations.
- [x] Replace face-api frame processing with MediaPipe `detectForVideo` and requestAnimationFrame scheduling.
- [x] Preserve local EAR, gaze, landmark overlay, closure timing, and drowsiness/distraction alert behavior.
- [x] Replace looping recovery copy with initializing, active, and explicit terminal error statuses.
- [x] Validate MediaPipe build, browser console, automatic camera startup, and unsupported-device messaging.

## Escalating Drowsiness Siren

- [x] Inspect the two-second eye-closure timer and active drowsiness-audio lifecycle.
- [x] Raise the siren level after the automatic drowsiness threshold and repeat an insistent alert loop while eyes remain closed.
- [x] Stop the sustained alarm immediately when live landmarks show the eyes reopened.
- [x] Validate loud escalation, recovery cancellation, and type safety before publishing.

## Personalized Welcome Experience

- [x] Inspect enrolled-profile storage, existing welcome flow, and multilingual voice-alert routing.
- [x] Prepare a native Web Speech female-voice preference with autoplay recovery and speech controls.
- [x] Add a personalized dashboard greeting and first-session welcome overlay using the enrolled driver name.
- [x] Add a one-time local completion flag, Start Safe Driving Session dismissal, and reopenable app-guide access.
- [x] Validate welcome presentation, browser speech playback, repeat-visit behavior, and type safety before publishing.

## Bilingual Live Console Narration

- [x] Inspect current language state, welcome speech helper, and Arm Live Console action.
- [x] Add English and Hindi Live Console welcome scripts with native voice-language preference.
- [x] Trigger the localized narration only after the driver activates Arm Live Console.
- [x] Validate language routing, replay behavior, and type safety before publishing.

## Audible Weather-Risk Guidance

- [x] Inspect weather-condition state, visibility/speed recommendations, and current alert-speech routing.
- [x] Add localized spoken announcements for each selected weather condition, visibility estimate, and safe maximum speed.
- [x] Prevent redundant announcements while preserving a new spoken alert after a weather transition.
- [x] Validate English and Hindi weather-announcement routing and type safety before publishing.

## MediaPipe Delegate Console Handling

- [x] Inspect the face-engine startup path and browser-console error forwarding around MediaPipe initialization.
- [x] Suppress only the known TensorFlow Lite XNNPACK informational delegate message before it reaches the prototype error reporter.
- [x] Preserve all other MediaPipe, camera, and runtime errors for diagnostics.
- [x] Validate local face monitoring startup, TypeScript, and production build before publishing.

## Supplied Feature Specification Integration

- [x] Extract the requested behavior and acceptance criteria from the supplied content.
- [x] Map the specification to the current Kavach state, components, and alert engine.
- [x] Implement the requested prototype changes while preserving existing safety flows, including visible auto/manual weather controls, live-weather telemetry, adaptive FCW and vision threshold readouts, and weather-adjusted blackspot radii.
- [x] Validate the integrated behavior, type safety, and production build before publishing.

## Automatic G-Force Crash Detection

- [x] Inspect the existing crash trigger, SOS countdown, and diagnostic telemetry surfaces.
- [x] Add a permission-aware DeviceMotion accelerometer listener with real-time G-force and peak-load tracking.
- [x] Route threshold breaches into the existing acoustic crash alert and 10-second SOS countdown without duplicate triggers.
- [x] Add a compact G-force gauge and desktop impact simulator for non-sensor environments.
- [x] Validate the sensor flow, iOS-safe permission handling, type safety, and production build before publishing.

## Voice-Guided Blackspot Spatial Alerts

- [x] Audit current GPS speed capture, Haversine assessment, and blackspot alert de-duplication.
- [x] Add speed-aware, non-overlapping bilingual caution and critical voice announcements with siren escalation.
- [x] Clear visual and audible blackspot alert state after the vehicle leaves the active geofence.
- [x] Surface live speed, nearest-hazard distance, alert-state telemetry, and pitch controls in the cockpit.
- [x] Validate live GPS and simulation transitions, speech handling, type safety, and production build before publishing.

## Automatic Passive Drive DND and Call Override

- [x] Implement the selected browser-prototype route and label all DND, SMS, and call actions as simulated device behavior.
- [x] Audit Passive Drive location, speed, call, text, and override simulation state.
- [x] Automatically engage and release the Passive Drive DND state around the 20 km/h speed threshold.
- [x] Add automatic driving auto-replies and a two-call-per-contact emergency override within two minutes.
- [x] Add a hands-free end-to-end diagnostic demonstration with clear execution telemetry.
- [x] Validate the automatic workflow, accessibility behavior, TypeScript, and production build before publishing.

## Hands-Free SOS Voice Cancellation

- [x] Inspect the SOS countdown, emergency modal, and existing speech utility interfaces.
- [x] Add a permission-aware bilingual SpeechRecognition lifecycle that begins with the post-crash SOS countdown.
- [x] Match approved Hindi, Hinglish, and English cancellation phrases; retain countdown safety when recognition is unavailable or fails.
- [x] Add live listening state, transcript diagnostics, and quick-test cancellation controls to the SOS interface.
- [x] Validate real-recognition fallback, simulated cancellation, TypeScript, and production build before publishing.

## SOS Recognition Phrase Coverage Correction

- [x] Audit transcript normalization and active recognition language selection for “मैं ठीक हूँ / mai theek hun”.
- [x] Expand Hindi, Hinglish, and English reassurance phrase variants used to cancel an active SOS countdown.
- [x] Validate simulated phrase matching, recognition fallback behavior, type safety, and production build before publishing.

## Active English SOS Listener Repair

- [x] Audit whether listener rotation interrupts final English transcript delivery before cancellation can occur.
- [x] Keep English confirmation recognition continuously available while preserving Hindi/Hinglish cancellation support.
- [x] Validate live-listening handoff, manual fallback, type safety, and production build before publishing.

## Automatic Active / Passive Mode Switcher

- [x] Assess supported browser sensor APIs and map unavailable proximity or ambient-light telemetry to honest diagnostic states.
- [x] Add sensor-fusion state that shifts between Active and Passive mode while retaining crash, GPS, and SOS safeguards.
- [x] Connect mode transitions to camera-processing lifecycle signals and device-motion stability cues.
- [x] Add a Night Shift HUD mode badge and clearly labeled Pocket / Dashboard Mount simulation controls.
- [x] Validate sensor fallbacks, existing safety monitor behavior, TypeScript, and production build before publishing.

## Standalone Head-Pose Drowsiness Detector

- [x] Define a six-point MediaPipe Face Mesh mapping and stable solvePnP pitch calculation.
- [x] Build automated head-down timing, visual HUD, chime, and non-blocking text-to-speech alert logic.
- [x] Verify the runnable Python source, installation instructions, and threshold-tuning guidance.

## Live Head-Pose Drowsiness Monitoring

- [x] Audit MediaPipe landmark geometry and the active DriverCam drowsiness-alarm lifecycle.
- [x] Add normalized real-time pitch estimation and a two-second head-down safety timer independent of EAR.
- [x] Expose head-pose diagnostics, alert reason, bilingual voice guidance, and automatic recovery in the cockpit.
- [x] Validate combined EAR and head-pose detection, type safety, production build, and visual presentation before publishing.

## Comprehensive Prototype Operating Guide

- [x] Review every implemented Kavach module, trigger, state transition, and browser permission requirement.
- [x] Write a detailed feature-by-feature explanation covering prototype behavior and intended real-world operation.
- [x] Identify explicit prototype limitations, safety boundaries, and the steps needed for production deployment.
- [x] Validate the guide’s coverage and deliver it as a readable text document.

## Automatic Evidence Vault Prototype

- [x] Define a browser-safe, explicitly labeled volatile frame-buffer and incident-capture lifecycle.
- [x] Capture low-resolution forward-camera frames in memory while the safety console is active and preserve them on an impact event.
- [x] Add an impact evidence record, local metadata extraction placeholder, cancel-and-wipe controls, and HUD diagnostics.
- [x] Validate the interaction with existing crash/SOS monitoring, browser fallbacks, type safety, and production build before publishing.

## SOS Countdown Duration Adjustment

- [x] Locate every automatic SOS countdown constant and related English/Hindi duration message.
- [x] Extend the cancelable emergency countdown from 10 seconds to 15 seconds without altering dispatch or cancellation behavior.
- [x] Validate the updated SOS timing, type safety, and production build before publishing.

## Standalone Single-File Kavach Source

- [x] Define browser-safe standalone replacements for the prototype’s core safety workflows and external integrations.
- [x] Build one complete HTML file with dashboard styling, simulated monitoring, a fifteen-second SOS flow, and local demo controls.
- [x] Validate the standalone source structure and provide clear usage notes for supported browser permissions.

## Complete Prototype Source Package

- [ ] Select the complete Kavach web source, configuration, documentation, and standalone file without build outputs or dependencies.
- [ ] Create a ZIP archive with the full prototype code and concise package notes.
- [ ] Validate the archive contents and deliver the downloadable ZIP file.
