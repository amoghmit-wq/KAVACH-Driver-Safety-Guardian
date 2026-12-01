## Live Console continuous vision validation

On 2026-08-19, the Live Console action transitioned successfully into the cockpit and requested the browser camera from the button gesture. The sandbox browser had no usable camera permission, so Kavach correctly preserved the default monitored-driver image and presented the `Camera unavailable` fallback state rather than a false live feed. The fallback now exposes the retained two-second eye-closure control plus the explicit drowsiness and gaze-away pitch simulations. A real camera-enabled device will keep the approved stream attached to the console for continuous landmark inference until the console exits.

The gaze-away simulator visibly entered the Hindi `Eyes on road` warning state and counted its sustained duration. Its presentation duration was extended to 4.6 seconds, allowing the 2.5-second sustained-distraction threshold and alert state to be observed reliably in slower browser environments.

Automated verification triggered the gaze-away simulator, waited 2.8 seconds, and confirmed the active Hindi `Eyes on road 2.8s` alert state before simulation cleanup. This verifies the sustained-distraction path and its timer threshold. The sandbox browser remains without a usable camera stream; actual landmark, EAR, FPS, and latency figures require testing in a camera-enabled browser after granting permission.
