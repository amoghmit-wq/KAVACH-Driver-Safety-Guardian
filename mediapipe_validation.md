# MediaPipe Runtime Validation

The version-locked **0.10.3** package publishes its browser ESM bundle as `vision_bundle.mjs`; the `vision_bundle.js` URL supplied in the original brief returns a not-found response for this release. Kavach therefore imports the installed `@mediapipe/tasks-vision@0.10.3` package, which resolves to the verified `vision_bundle.mjs` runtime, while keeping the WASM root version-locked at the same release.

The driver-monitoring engine explicitly fetches the Face Landmarker model before instantiation, renders frames only after the video has current data, and presents terminal setup errors rather than scheduling an uncontrolled reload loop.
