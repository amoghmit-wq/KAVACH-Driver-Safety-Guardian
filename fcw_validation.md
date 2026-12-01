# Forward Collision Warning Validation Notes

## Browser checks

- The cockpit loaded with the new **FCW_02** road-ahead module and no runtime error.
- The default deterministic envelope at **48 m / 58 km/h** displayed a **safe** state with TTC telemetry.
- The **sudden cut-in** control produced a **critical** state at **7 m**, with a red viewport frame, lead-object box, TTC of 0.2 seconds, and brake-now copy.
- A manually adjusted **18 m / 58 km/h** case produced the intended **caution** state at 2.9 seconds TTC, with amber box and following-distance warning.
- Switching the weather simulator to **rain** showed the FCW **weather sensitivity +25%** multiplier and retained the caution envelope for the same distance and speed.
- The browser console remained clear of reported FCW runtime errors after the critical, caution, and rain scenarios.
- Browser camera access was not available in this validation environment. The panel retained its explicit camera-optional simulation state.

## Scope boundary

The live camera path uses an on-device temporal-contrast contour fallback for the prototype. It labels candidates conservatively and documents that production operation requires calibrated semantic vehicle detection and validation; it does not make braking decisions.
