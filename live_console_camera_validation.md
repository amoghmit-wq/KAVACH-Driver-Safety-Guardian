# Live Console Camera Activation Validation

The Live Console command now calls the driver-facing browser camera API during the click gesture, then enters the cockpit. When a stream is granted, the DriverCam panel binds the stream to a live video element, loads the face-analysis model, draws the 68-point landmark overlay, measures EAR continuously, and uses the established safety callbacks for sustained low-EAR alerts.

The sandbox browser does not provide a camera stream, so its correct fallback rendered: the default driver image, visual eye-tracking treatment, translated **Camera unavailable** state, and manual two-second drowsiness control. This does not suppress a real-device permission request; a user who grants browser camera permission proceeds directly to the live machine-vision feed.
