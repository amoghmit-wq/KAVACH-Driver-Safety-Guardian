# Kavach Prototype: Detailed Working Guide

## 1. What Kavach Is

**Kavach** is a browser-based Edge-AI driver-safety prototype. It is designed as a cockpit-style safety console that demonstrates three connected stages of road safety:

| Safety stage | Goal | Principal prototype modules |
|---|---|---|
| **Pre-accident** | Detect fatigue, distraction, hazardous road conditions, risky driving context, and blackspot proximity before a collision. | DriverCam, Forward Collision Warning, weather adaptation, blackspot detection, Passive Drive, Active/Passive mode switcher. |
| **Mid-accident** | Detect a severe impact and move immediately into an emergency response state. | G-force monitor, crash alarm, emergency state machine. |
| **Post-accident** | Give the driver time to stop an incorrect alert, then expose essential medical information and assemble a response payload. | SOS countdown, bilingual speech cancellation, Emergency Medical QR, fleet map, alert log. |

The prototype runs in a standard web browser. It uses browser permissions for the camera, microphone, location, motion sensor, and—where a browser provides them—battery, light, and proximity signals. It is **not** an emergency-dispatch service, medical device, collision-control system, or Android system-DND controller. Wherever the browser cannot reach a device capability, Kavach presents that condition clearly and offers a labeled pitch/demo path rather than pretending the signal is live.

> **Core operating idea:** Kavach is an on-device safety console. It observes, warns, gives the driver an opportunity to respond, and prepares safety information. The current prototype does not contact public emergency services or transmit private data to an external backend.

## 2. Main System Flow

```text
First visit
    → Driver enrollment and emergency-profile storage
    → Welcome briefing and language/audio setup
    → Cockpit opens and requests the driver-facing camera
    → Pre-accident safety monitors run in Active mode
         ├─ DriverCam: eyes, gaze, head posture
         ├─ FCW: distance/TTC risk envelope
         ├─ Weather + GPS: safe-speed and sensitivity adaptation
         ├─ Blackspots: Haversine proximity warnings
         └─ Passive Drive: speed-triggered DND simulation

Severe impact detected
    → Crash alarm + Mid-Accident state
    → 10-second SOS countdown + bilingual verbal cancellation listener
         ├─ Driver cancels → normal monitoring resumes
         └─ No cancellation → response is marked dispatched
              → Emergency Medical QR becomes visible
              → map, location payload, and alert history remain available
```

The main React page assembles the cockpit. A central state hook maintains the current safety phase, sensor readings, warning states, alert log, weather profile, SOS timer, and emergency payload. Individual visual cards do not independently dispatch an emergency; instead, they report signals into this shared safety state so that alerts, sounds, and phase changes remain coordinated.

## 3. First-Use Enrollment and Emergency Profile

### What the driver enters

The first screen is the **Identity Arming Console**. It collects the information that a responder would need if the driver cannot unlock or operate the phone:

| Profile channel | Stored information | Why the prototype needs it |
|---|---|---|
| Identity | Name, age, address, phone number, sex. | Identifies the driver and supports the emergency payload. |
| Vehicle | Vehicle number. | Lets a bystander or fleet responder connect the person to the vehicle. |
| Medical | Blood group, allergies, conditions, medications. | Provides critical context for first-response handover. |
| ICE routing | One or more emergency contacts, phone numbers, and relationships. | Supplies the emergency-contact portion of the payload. |

### How it works

The form is deliberately presented as an **arming sequence** rather than a normal signup screen. Kavach validates that the minimum required fields exist before the console can arm. The completed profile is saved in browser local storage on that device. After the form is verified, the cockpit is unlocked, the welcome narration starts, and camera permission is requested.

The profile is used locally by the Emergency Medical QR screen. In the prototype, this is a device-local record, not a cloud medical record. Clearing browser site data removes it.

### How this would work in production

A production deployment should encrypt profile data at rest, obtain explicit consent for each data field, offer retention/deletion controls, and separate the **minimum lockscreen payload** from richer medical records. The QR should be signed or time-limited so responders can distinguish an authentic active emergency payload from a copied code.

## 4. Personalized Welcome, Language, and Sound

### Personalized welcome

After enrollment, Kavach reads the driver’s saved name and opens a welcome overlay. It summarizes the protection model—driver vision, Forward Collision Warning, blackspot alerts, and crash response—then gives the driver a clear action to begin the safety session. Completion is remembered locally so the overlay does not block every return visit. The **View App Guide** control can open it again.

The welcome narration uses the browser’s native speech synthesis. Kavach prefers a language-appropriate, female-presenting voice where the operating system exposes a suitable voice. Browser autoplay policies can block speech until a user interaction; the form submission and console-arm action are treated as valid gestures, while replay and stop controls remain available.

### English and Hindi operation

The EN/HI toggle switches the visible copy and the language used by safety narration. The selection persists in local storage. The language setting is used by drowsiness alerts, FCW warnings, weather guidance, blackspot voice alerts, emergency narration, and the SOS cancellation interface.

### Alert sound design

Kavach synthesizes short tones and alarms with the browser’s Web Audio capabilities. These include acknowledgement clicks, FCW chirps, blackspot warning tones, a crash siren, SOS countdown ticks, and a distinctive drowsiness alarm. Text-to-speech voice clips or browser speech synthesis add the spoken explanation so the driver does not need to read small text during a risk event.

The sound control mutes audible output but does not disable visual state changes. In a real product, an always-visible silence status and a hardware-safe minimum alert policy would be required for critical events.

## 5. Automatic Active and Passive Monitoring Modes

Kavach has two operating modes:

| Mode | What is running | Intended use |
|---|---|---|
| **Active** | DriverCam and FCW camera processing, as well as all lightweight safeguards. | Phone is dashboard-mounted or the driving session needs full visual monitoring. |
| **Passive** | Heavy camera processing is paused; motion, location, weather, crash, SOS, and Passive Drive safety paths remain available. | Phone is considered pocketed, screen-down, or operating under a low-resource condition. |

### Mode decision logic

The mode switcher fuses the signals that a browser can actually expose: camera state, device motion, battery level, optional proximity events, and optional ambient-light events. A **Dashboard Mount** diagnostic state represents a visible, mounted phone and moves Kavach toward Active monitoring. A **Pocket** diagnostic state represents an obscured or pocketed phone and moves it toward Passive monitoring. The HUD labels unavailable sensors instead of inventing measurements.

When Passive mode is selected, DriverCam and FCW receive `monitoringEnabled = false` and stop their expensive live-video processing. Crucially, crash sensing, GPS/weather logic, blackspot monitoring, SOS, and Passive Drive continue. When conditions return to a dashboard-style state, camera monitoring can resume.

### Real-world boundary

Many web browsers do not consistently provide proximity or ambient-light APIs, especially on mobile devices. A browser tab may also be suspended in the background. Therefore, the prototype’s automatic mode capability is honest but incomplete. A production Android companion would use native sensor access and a foreground safety service for reliable background operation.

## 6. DriverCam: Local Face, Eye, Gaze, and Head-Posture Monitoring

### Camera start and privacy behavior

Once a driver profile is complete, Kavach asks the browser for the front-facing camera. It first requests a user-facing 640×480 stream and falls back to the default camera if a preferred-camera constraint is unavailable. Permission denied, missing camera, interrupted stream, and unsupported browser states are all shown explicitly. Returning focus after a permission change can retry an interrupted stream.

Camera frames are processed locally in the browser through MediaPipe Face Landmarker. The engine is version-pinned and explicitly loads its model before use. It first prefers GPU processing and falls back to CPU processing if the GPU delegate is unavailable. The webcam image and facial landmarks are not uploaded by the prototype.

### Landmark overlay

For every valid face frame, the DriverCam draws a landmark overlay on the actual camera feed. This makes the system’s current field of view visible: the driver can see whether the face is detected and whether the gaze/eye/head calculations have usable points. If no stable face is found, the UI reports that state rather than treating an unknown face as attentive.

### Eye Aspect Ratio (EAR) drowsiness detection

EAR estimates whether an eye is open by comparing vertical eyelid distances with horizontal eye width. Kavach calculates it from both MediaPipe eye contours and averages the values. A lower value means the eyelids are closer together.

| Stage | Logic | Kavach action |
|---|---|---|
| Attentive | EAR remains above the active threshold. | DriverCam reports normal monitoring. |
| Suspected eye closure | EAR drops below the threshold. A continuous timer starts. | The HUD shows closure duration. |
| Drowsiness alarm | Low EAR continues for more than two seconds. | A visual drowsiness state, spoken warning, and loud escalating siren start. |
| Recovery | Consecutive open-eye frames confirm the driver has reopened their eyes. | The alarm is stopped only after a stable recovery; an isolated noisy frame does not dismiss it. |

Weather can make the eye threshold slightly more conservative because adverse conditions raise the overall safety sensitivity. EAR is a prototype approximation, not a clinical diagnosis. Glasses, glare, low light, face angle, and partial occlusion can reduce confidence.

### Distraction / gaze-away detection

Kavach computes a normalized offset of the nose from the center of the eye line. A sustained large offset indicates that the face has turned away from the expected road-facing position. If the gaze-away condition persists for roughly 2.5 seconds, the system marks the driver as distracted and issues an **Eyes on Road** warning. It clears when the face returns to a centered range.

### Head-nod drowsiness detection

Head-pose monitoring is independent of the eyelid channel. This matters when eyelid landmarks are less reliable—for example, because of sunglasses, a visor, or eye occlusion—while enough face geometry is still visible.

The browser version uses a normalized pitch proxy from the MediaPipe mesh. It compares the nose position with the eye line and scales the result by face height. The first stable frames establish the driver’s upright baseline. Later frames are evaluated against that baseline, so the system responds to a downward change rather than assuming every driver sits at the same angle.

| Head-pose state | Logic | Result |
|---|---|---|
| Calibrating | Stable face points are being collected. | The HUD displays calibration progress. |
| Upright | Current normalized pitch is close to the saved baseline. | No head-nod timer runs. |
| Head down | Relative pitch crosses the calibrated downward margin. | A visible timer begins, independently of EAR. |
| Head-nod alarm | Head-down state lasts more than two seconds. | Red **head-nod detected** status, alert sound, and bilingual instruction to keep the head up. |
| Recovery | Pitch returns above the down threshold. | Timer and head-pose alarm clear. |

The attached standalone Python example demonstrates a more traditional OpenCV `solvePnP` approach for six facial anchors and Euler pitch. The current web prototype uses the lighter normalized landmark method because browser MediaPipe returns screen-normalized mesh geometry and the cockpit needs low-latency processing without a native OpenCV runtime.

### Combined drowsiness policy

EAR, head-nod, and gaze-away signals have separate timers. Any one can independently surface a driver-safety warning. The cockpit records the active drowsiness source—eye closure or head nod—so the driver and a demo audience can see why an alert appeared. This redundancy makes the prototype more resilient than relying on a manual "simulate drowsiness" button or on a single facial metric.

## 7. Forward Collision Warning (FCW)

The FCW card demonstrates a time-to-collision (TTC) safety envelope. It supports a camera-oriented road-ahead session and deterministic pitch controls for vehicle distance, own speed, and sudden cut-in behavior. It does **not** claim to be a calibrated production ADAS ranging system.

### Risk calculation

The module represents a lead object’s distance, image-box growth, and vehicle speed. It converts the current speed to metres per second, estimates a relative closing speed, and derives a TTC estimate. Very short TTC or a sufficiently large, fast-growing object box changes the risk from **Safe** to **Caution** or **Critical**.

| FCW risk | Prototype response |
|---|---|
| Safe | Normal telemetry; no urgent sound. |
| Caution | Visual caution state and short warning chirp. |
| Critical | Stronger visual warning, fast beeps, and bilingual emergency voice guidance. |

Weather changes the FCW sensitivity multiplier. Fog, rain, snow, and storm conditions extend warning envelopes because lower visibility and lower traction leave less time to react. In Active mode, the FCW camera session can operate; in Passive mode it pauses to preserve resources while other safeguards remain available.

### Production path

A road-ready FCW system needs calibrated camera intrinsics, a validated object detector/tracker, sensor fusion with radar or depth data, vehicle-specific braking dynamics, controlled latency, and automotive safety validation. Kavach’s FCW is a UX and decision-flow prototype, not an automatic braking controller.

## 8. Weather Risk Adaptation

Kavach supports both **Auto GPS Weather** and **Manual Demo** modes.

### Auto GPS Weather

When the driver grants location access, the browser obtains coordinates and the app requests current weather from Open-Meteo. The response is converted into a safety profile such as clear, cloudy, rain, storm, fog, or snow. The cockpit records sync status, location text, timestamp, and any error instead of silently substituting a condition.

### Manual Demo weather

For a presentation, the driver can select rain, fog, snow, and other presets without waiting for real weather. Manual mode is clearly marked as an override. Returning to Auto mode resumes location-based refresh.

### What changes when weather changes

The selected condition updates multiple safety systems together:

| Adaptation | Example outcome |
|---|---|
| Recommended safe speed | Less visibility and poor traction lower the displayed maximum safe speed. |
| Spoken guidance | The voice announces the weather type, estimated visibility, safe speed, and concise advisory. |
| FCW sensitivity | Caution/critical TTC envelopes become more conservative. |
| Blackspot warning radius | Approach warnings can be issued earlier under adverse conditions. |
| DriverCam threshold | Eye monitoring can use a weather-adjusted threshold. |

The safe-speed display is an advisory rule in the prototype. It should not be treated as legal speed advice or a replacement for posted limits and driver judgement.

## 9. Blackspot Detection and Geofencing

Kavach contains a small mock dataset of high-risk locations. Each point includes coordinates, risk level, primary hazard, and historical-crash context. The prototype calculates the driver’s distance from these points using the Haversine formula, which estimates distance between two latitude/longitude coordinates.

### Alert zones

| Zone | Nominal distance | Response |
|---|---:|---|
| Warning zone | Within 500 m | Yellow/amber approach notice, chime, spoken caution, and distance gauge. |
| Critical zone | Within 150 m | Red critical state, siren, urgent spoken speed-reduction guidance. |
| Clear | Beyond the active geofence | Visual and audio warning clears. |

The card can use live browser GPS through `watchPosition` or a pitch simulation. The simulation lets a presenter select a blackspot, set distance from 0 to 1,000 m, and adjust speed. Alert language and urgency adapt to the driver’s selected EN/HI language and the current weather profile.

The map visualizes the vehicle marker, blackspot markers, and hazard zones. The dataset is intentionally mock data; a production version requires vetted crash-location data, government/road-authority data agreements, regular updates, confidence scoring, and privacy-safe location retention.

## 10. Passive Drive and Smart DND Demonstration

Passive Drive is a browser representation of an Android companion feature. Its purpose is to show what might happen while a driver is moving even if the cockpit camera is not running.

When enabled, speed above **20 km/h** activates a simulated Smart Do Not Disturb request. The card shows the speed source—GPS, pitch control, or diagnostic—and records its latest event. It can demonstrate:

| Situation | Prototype behavior |
|---|---|
| Vehicle begins moving above threshold | Smart DND changes to requested/active. |
| Incoming message | A simulated driving auto-reply is shown. |
| Same caller calls twice within two minutes | A simulated urgent-call override is opened. |
| Vehicle slows/stops | DND safety state is released or returned to armed/stationary. |
| Automated demo test | The feature steps through a hands-free diagnostic sequence. |

Web pages cannot directly set the Android operating system’s DND state, intercept calls, or send SMS messages. Those actions are explicitly simulated. A real implementation requires a native Android companion, the appropriate user-granted permissions, transparent disclosure, and compliance with Play policy and regional communications rules.

## 11. G-Force Crash Detection

Kavach listens to the browser’s `DeviceMotionEvent` where a supported device exposes it. The app combines available acceleration components into a total G estimate, tracks a peak value and history, and can ask for explicit iOS motion permission when required.

If the calculated impact reaches or exceeds the prototype threshold of **4 G**, Kavach triggers the same crash path as the desktop impact simulator. Duplicate-event protection prevents a burst of accelerometer values from repeatedly starting new emergencies.

### Crash state transition

1. The G trace records the peak and a sensor ping.
2. The crash alarm sounds and the cockpit enters the Mid-Accident state.
3. The system moves to the Post-Accident SOS countdown.
4. The driver can cancel through the on-screen **I’m Okay** control or a supported hands-free voice confirmation.
5. If the countdown ends without cancellation, the response is marked dispatched and the Emergency Medical QR screen becomes available.

The 4 G threshold is a prototype trigger selected for a conspicuous demonstration. Real crash detection needs vehicle-specific calibration, filtering, false-positive analysis, additional signals such as speed change and orientation, and test data from controlled impacts.

## 12. SOS Countdown, Dispatch State, and Hands-Free Cancellation

The SOS card is the post-crash decision point. It begins with a ten-second visible countdown, audible ticks, emergency instructions, and location status. It is designed to avoid requiring the driver to read small text or perform a complex action after a possible crash.

### Manual cancellation and dispatch

The driver can press **I’m Okay** to cancel. This stops the countdown, clears the emergency state, and plays a confirmation chime. A separate manual-dispatch path is available for a situation where the driver wants to escalate before the timer ends.

### Voice cancellation

Where the browser supports the Web Speech recognition API, Kavach begins a continuous recognition session while the SOS countdown is active. It displays one of several states: unsupported, idle, listening, processing, error, or cancelled. The current transcript and any recognition error are shown for diagnostic transparency.

The matching logic normalizes case, punctuation, apostrophes, and spacing before comparing a transcript with approved reassurance phrases. Recognized variants include:

| Language | Example cancellation phrases |
|---|---|
| English | “I am okay”, “I’m okay”, “I am safe”, “cancel SOS”, “stop emergency”. |
| Hindi | “मैं ठीक हूँ”, “मैं सुरक्षित हूँ”, “एसओएस रद्द करो”, “अलर्ट बंद करो”. |
| Hinglish | “mai theek hun”, “main theek hoon”, “mai safe hun”, “SOS cancel karo”. |

The English listener keeps a continuous `en-IN` recognition session active so a complete final transcript is not interrupted mid-sentence. Hindi mode uses `hi-IN`. If the browser does not support recognition or denies microphone access, the countdown **continues safely** and the visible manual cancellation control remains the fallback. The card includes a clearly labelled simulation control for a pitch demonstration; that control does not pretend to be microphone input.

### Production path

Real emergency escalation should include multi-channel confirmation, secure server-side event logging, retry policies, consented emergency contacts, location accuracy metadata, responder acknowledgements, and a human-reviewed false-alarm policy. Browser speech recognition reliability varies by device, network, language model, and permission state, so it must remain an assistive cancellation path rather than the only route to safety.

## 13. Emergency Medical QR Lockscreen

After a countdown ends without a driver cancellation, Kavach shows the **Emergency Medical QR** view. This is designed to resemble a lockscreen-style responder surface: a bystander should be able to scan the QR code without being given normal app navigation or personal-device access.

The QR payload is generated from the enrolled local emergency profile. It can contain the driver’s identity, blood group, allergies, conditions, medications, emergency contacts, vehicle number, phone number, and address. The screen uses larger critical information and an explicit end-alert action.

In the prototype, QR visibility is a browser UI state. A real mobile application would need operating-system lockscreen support, an intentionally limited payload, access control, tamper resistance, encryption, and a revocation mechanism. Medical data should never be exposed by a QR code without informed consent.

## 14. Maps, Location, and Alert History

The map modules use browser location data where permission is granted. A fleet-map view becomes active in the post-accident state and presents the latest available position as part of the response context. The user can also inspect alert history, which records timestamped informational, warning, and critical events across pre-, mid-, and post-accident phases.

The map loader is shared so the browser does not load the Google Maps JavaScript library more than once. GPS is inherently imperfect; the interface must show whether a location was acquired and should never imply precise live tracking when permission or signal is absent.

## 15. Safety State and Alert Coordination

Kavach deliberately centralizes state changes. This prevents a visual card, a sound engine, and the SOS sequence from drifting out of sync.

| Event source | Shared-state effect | Driver experience |
|---|---|---|
| EAR stays low | Drowsiness state and source become active. | Escalating siren and eye-closure warning. |
| Head down stays below baseline | Head-nod state and source become active. | Red head-nod banner and keep-head-up guidance. |
| Face turns away | Distraction state becomes active. | Eyes-on-road warning. |
| FCW reaches risk envelope | FCW risk changes. | Caution or critical forward-collision alert. |
| Weather changes | Adaptation profile changes. | Updated safety speed and monitoring sensitivity. |
| GPS approaches blackspot | Proximity alert changes. | Approach or critical road-hazard warning. |
| Motion reaches crash threshold | Phase becomes Mid, then Post. | Crash alarm and SOS countdown. |
| SOS cancellation succeeds | Phase returns to Pre. | Recovery chime and normal monitoring. |

This is the reason the prototype can combine multiple safety features without asking the driver to operate separate panels during an emergency.

## 16. What to Demonstrate During a Prototype Walkthrough

1. **Create an emergency profile.** Complete the identity, medical, and ICE channels, then verify the profile to arm the cockpit.
2. **Allow camera access.** Show the live face overlay, EAR reading, eye state, gaze status, and head-pose calibration state.
3. **Demonstrate a vision safety event.** Use the DriverCam simulator or a controlled posture change to demonstrate eye closure, gaze-away, or head-down alert behavior. Do not operate a vehicle while testing.
4. **Change weather.** Toggle Auto GPS/Manual Demo and select fog or rain. Observe safe-speed guidance and sensitivity changes.
5. **Use blackspot simulation.** Choose a location and move its virtual distance below 500 m and then 150 m.
6. **Show Passive Drive.** Set a speed above 20 km/h and demonstrate DND, auto-reply, and the two-call override simulation.
7. **Demonstrate crash response.** Use the desktop impact simulator, observe the 10-second countdown, cancel with the visible button or a supported voice phrase, then repeat and allow the QR responder screen to appear.

## 17. Prototype Limitations and Required Production Work

| Prototype limitation | Why it matters | Production requirement |
|---|---|---|
| Browser permissions can be denied or revoked. | Camera, microphone, GPS, and motion are not guaranteed. | Permission education, health checks, fallback workflows, and native capability where needed. |
| Browser tabs can be paused in the background. | Background crash or passive monitoring is not reliable. | Native Android/iOS foreground service and OS-level lifecycle management. |
| Facial analysis is a lightweight safety signal. | Lighting, camera placement, occlusion, and individual physiology affect performance. | Diverse validation data, confidence scoring, calibration, false-positive analysis, and explicit safety policy. |
| FCW uses a prototype TTC envelope. | It is not calibrated ranging or braking. | Validated perception stack, sensor fusion, vehicle integration, and functional-safety engineering. |
| Emergency dispatch is simulated. | No real responder currently receives the event. | Authenticated backend, contact verification, delivery acknowledgements, retry strategy, and regional emergency-service integration. |
| Smart DND/calls/SMS are simulated. | Web pages cannot control Android telecommunications features. | Native companion app, declared permissions, user consent, and policy review. |
| Medical data is stored locally. | Browser storage is not a clinical data store. | Encryption, data-minimisation, access controls, audit trail, consent, and retention controls. |

## 18. Privacy and Responsible Use

Kavach should be positioned as an assistance and awareness system. It must not promise accident prevention, diagnosis, guaranteed emergency response, or legal-speed decisions. The driver remains responsible for vehicle control and compliance with local law.

The existing prototype favors local processing for facial landmarks and profile data. Any production system must make data use visible: what is sensed, what stays on device, what leaves the device, who can access it, how long it is retained, and how the driver can delete it. Consent should be specific rather than bundled into a generic signup action.

## 19. Conclusion

The Kavach prototype demonstrates a unified safety experience rather than isolated demo cards. The system starts with a locally stored responder profile, monitors driver attention and road risk while in Active mode, keeps lightweight safeguards running in Passive mode, adapts sensitivity to weather and location context, detects an impact signal, gives the driver a spoken and visible chance to cancel, and exposes essential medical information if the driver remains unresponsive.

Its next engineering step is not simply adding more screens. It is turning each prototype signal into a dependable, consented, validated mobile safety service with native background operation, secure response infrastructure, and controlled real-world testing.

## References

[1]: https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker "MediaPipe Face Landmarker"
[2]: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia "MDN: MediaDevices.getUserMedia"
[3]: https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API "MDN: Geolocation API"
[4]: https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent "MDN: DeviceMotionEvent"
[5]: https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API "MDN: Web Speech API"
