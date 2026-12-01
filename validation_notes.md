# Kavach validation notes

## 2026-08-18 — initial cockpit render

The cockpit entered successfully after the Emergency QR JSX repair. In the sandbox browser, camera permission was unavailable, so the driver monitor displayed its explicit camera-unavailable fallback rather than a default-person image. The production path now requests a user-facing webcam and draws live model landmarks when permission is granted.

## 2026-08-18 — language and fallback verification

The live cockpit language switch changed the localized components from English to Hindi, including the driver-monitoring status, camera-permission message, weather card, FCW action, crash action, and Emergency QR launch action. The dashboard’s former primary manual eye-closure button was removed; the hold control appears only in the explicit no-camera fallback panel.

## 2026-08-18 — refined live face-scan behavior

The driver monitor now waits for three consecutive detected face frames before entering a **face scan locked** state. Landmark points are still drawn while the scan is acquiring. Once locked, the app begins a five-frame smoothed EAR measurement, records eyelid gap and gaze displacement, starts the existing two-second closure timer when EAR stays below 0.23, and clears it only after EAR recovers past 0.25. The sandbox browser has no camera permission, so the hardware-camera path was validated by compilation and code-path inspection; its explicit unavailable-camera fallback rendered correctly.

## 2026-08-18 — vision engine readiness

The face-model asset returned a valid HTTPS redirect response, TypeScript completed without errors, and the camera panel now reports **Vision Engine Online** only after both `getUserMedia` has supplied a live stream and the two face-analysis models have loaded. If model initialization fails, the user still sees the live camera and an explicit offline notice rather than being placed into a false demo state. The sandbox browser has no camera permission, so its fallback was the expected outcome; a device with camera permission will start the scan-lock and EAR loop automatically.

## 2026-08-18 — dispatcher map loader

The dispatcher map uses the sole `MapView` instance and a shared module-level Google Maps script promise. The loader returns immediately when the API is already available and reuses an in-progress or existing API script instead of inserting a second copy. TypeScript passed, the live dispatcher map rendered, and the browser console was empty after entry to the cockpit, including no duplicate Google Maps API warning.

## 2026-08-18 — first-use driver enrollment

The initial render correctly routes a driver with no complete local profile to the bilingual enrollment checkpoint. The screen captures name, phone, home address, vehicle number, blood group, age/sex, optional medical tags, and family/ICE contacts, explaining that the static prototype stores the data only in the current browser. A temporary synthetic profile was then set in the sandbox browser only to exercise the completed-profile path; it is not application seed data.

The complete temporary profile passed the first-use gate and reached the hero, then the live cockpit, as expected. The live console exposes the emergency QR command for the next verification step.

The lockscreen QR correctly rendered the temporary profile’s blood group, driver identity, phone number, vehicle number, home address, allergy status, and ICE contact. The synthetic profile was removed from the sandbox browser immediately after verification, leaving the application’s first-use enrollment behavior intact.

## 2026-08-19 — Blackspot geofence feature

The Blackspot Detection panel loaded a Google Maps geofence view with eight illustrative prototype locations, 500 m warning rings, a 150 m active critical ring, location markers, and a driver-position marker. In pitch mode, the simulator correctly moved the assessment from a 500 m warning state to a 150 m critical state. The prevention log recorded both the expected Hindi warning and critical entries, including the selected hazard and measured distance. Sound cues were invoked by the same threshold transitions; browser audio output was not independently measurable in the automated environment.
