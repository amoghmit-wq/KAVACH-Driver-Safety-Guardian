# Kavach — Design Brainstorm

Kavach ("armor" in Sanskrit) is an Edge-AI Driver Safety & Accident Prevention app. The prototype is a dark-mode, in-vehicle cockpit dashboard with three phases: Pre-Accident (drowsiness AI, FCW, weather risk), Mid-Accident (crash detection via accelerometer + simulated button), Post-Accident (SOS countdown, GPS SMS payload, dispatcher fleet map).

## Three Candidate Approaches

### 1. "Command Deck" — Aerospace Mission Control
Aerospace telemetry aesthetic: phosphor-green/amber data readouts, monospace instrumentation, thin grid lines, scanline texture. Feels like sitting inside a fighter-jet cockpit console.
**Probability: 0.07**

### 2. "Night Shift" — Automotive HUD Minimalism
Near-black matte surfaces, restrained white/light-grey data, one signature accent (electric amber), generous negative space, thin sans-serif, subtle depth via layered translucent cards. Feels like a premium car's heads-up display and ambient cockpit lighting. Calm, trustworthy, professional.
**Probability: 0.05**

### 3. "Signal Storm" — Neon Alert Cyberpunk
Deep charcoal with red/cyan neon glows, pulse rings, glitch textures, aggressive alert choreography. High drama for the crash moments.
**Probability: 0.03**

## CHOSEN: "Night Shift" — Automotive HUD Minimalism

**Design Movement**: Automotive HMI / Heads-Up Display design language (think Polestar, Tesla, Bosch HMI) crossed with editorial data-journalism clarity. Not cyberpunk — no neon spam. The calm confidence of safety engineering.

**Core Principles**:
1. Dark matte cockpit surfaces — surfaces are near-black charcoal with faint layered depth (translucent cards, 1px hairline borders), never pure #000.
2. One accent, one meaning — electric amber (#F5A623 family) is the single signature color, used for primary interactive elements and the Kavach brand; semantic red/green/blue are reserved strictly for alert/safe/telemetry states.
3. Data as instrument, not decoration — every number, gauge, and readout must be legible at a glance from a windshield-mounted position; large monospaced numerals, small uppercase labels.
4. Motion communicates urgency — UI is calm until an alert fires; then the alert system (beacon pulse, screen-edge tint, big type) takes over with deliberate, rhythmic motion.

**Color Philosophy**: The dark cockpit reduces glare during night driving and signals that this is a machine interface, not a website. Amber = Kavach brand + caution. Red only appears during alerts/crash state — making it unmissable. Green-blue telemetry (#3DD6C4 family) signals "all systems nominal." Emotional intent: trust, vigilance, calm authority.

**Layout Paradigm**: Cockpit instrument cluster — an asymmetric dashboard: a dominant left "sensor feed" zone (driver cam + drowsiness overlay), a right rail of stacked instrument cards (weather, telemetry, accelerometer G-force live trace), and a bottom status bar (phase indicator, mode toggle, alert log). Phase transitions re-theme the whole screen (calm amber → urgent red). Avoid centered symmetric layouts.

**Signature Elements**:
1. The "Kavach Shield" — a six-sided shield glyph used as logo, favicon, and phase badge; it pulses amber during monitoring, red during SOS.
2. Beacon ring — a concentric pulse ring around the driver cam and the SOS timer, animated via transform/opacity only.
3. Hairline instrument panels — 1px borders, uppercase 11px tracking-wide labels, monospace values (JetBrains Mono).

**Interaction Philosophy**: Large touch targets (44px+) for in-vehicle use; instant tactile feedback (scale 0.97 press, ≤160ms). Critical actions (I'M OKAY, SIMULATE CRASH) are oversized and physically satisfying. Everything else stays out of the way.

**Animation**: Calm idle: 200ms ease-out fades, 30-60ms staggered card entrances. Alert state: rhythmic beacon pulse (transform scale 1→1.06, 700ms linear-ish loop), screen-edge red vignette sweep, countdown digits in tabular-nums. NEVER animate layout properties. Gate non-essential motion behind prefers-reduced-motion.

**Typography System**: "Sora" (600/700) for display/UI headings — geometric, technical, automotive. "JetBrains Mono" (400/500/700) for all numerals, telemetry, labels-with-values. Hierarchy: uppercase 11px letter-spacing .12em labels → Sora 15px card titles → large tabular numerals.

**Brand Essence**: Kavach is the driver's digital armor — an on-device guardian that watches, warns, and acts when you can't. For fleets and safety-conscious drivers. Personality: vigilant, calm, precise.

**Brand Voice**: Short imperative alerts, zero fluff. Headlines read like cockpit telemetry. Examples: "EYES CLOSED — WAKE UP." / "Crash signature detected. SOS armed in 10s." Banned: "Welcome to our website", "Get started today".

**Wordmark & Logo**: KAVACH wordmark in Sora 700 with wide tracking, preceded by the shield glyph in amber. Never default-font brand text.

**Signature Brand Color**: Kavach Amber — oklch(0.78 0.16 70) (~#F5A623). Ownable, visible against dark surfaces, distinct from Tesla red and Volvo blue.

## Sound Design (WebAudio synthesized — no external files)
- Drowsiness warning: 3-tone escalating beep (880Hz square-ish pulse train), loud and insistent.
- FCW warning: dual-tone short chirp.
- Mode toggle: soft single click-beep (660Hz, 60ms).
- Crash detected: hard alarm — 2kHz+ siren pulse with low thud.
- SOS countdown: ticking pulse each second (1kHz, 30ms), final 3s faster.
- "I'M OKAY" dismiss: warm two-note descending chime.
- SMS dispatched: success double-chime.
- Sensor signal ping: subtle 800Hz blip on accelerometer events (≤10ms indicator).

## Style Decisions

The entry screen presents the **active Kavach cockpit first**, rather than a marketing landing page. A live driver-monitoring sensor zone, operational instrument rail, and status system establish the system state before explanatory copy.

Telemetry hierarchy is carried by **JetBrains Mono values and compact uppercase labels**, with Sora reserved for supporting UI headings. Kavach Amber shield marks, calm beacon rings, hairline instrument panels, and sparse HUD gridlines carry the identity; background vehicle imagery only establishes contextual atmosphere.

All entry-screen language follows the safety-firmware voice: short status labels, confidence values, armed-system readouts, and concise action language.

The entry-screen sensor zone uses a dedicated camera frame, face-contour geometry, eye points, landmark dots, and a **68 PTS · TRACK** readout. This visible machine-vision cue remains present before a live camera is opened, then gives way to the actual face landmark overlay in the cockpit.

The lower entry strip is an instrument command bar rather than a marketing footer: phase, vision, and SOS readiness remain visible beside a command-coded **Arm Live Console** action. Operational state is always read before telemetry detail and log information.

The first-use identity screen follows the same **console arming sequence** paradigm: responder-profile fields are presented as input channels, while profile state, responder payload, SOS link, and console lock remain visible as instrument readouts. Its language uses short firmware states such as **ARM RESPONDER PAYLOAD**, **PENDING**, and **VERIFIED**, with the Kavach shield treated as a recurring readiness badge.

The identity arming screen is a **live cockpit readiness panel**, not a conventional onboarding form. Responder fields stay secondary to QR, SOS, profile-lock, and arming-rail status. JetBrains Mono carries every operational value, channel, placeholder, and status while Sora remains reserved for command headings. Shield-framed badges, the amber vertical arming rail, sparse gridlines, and flatter instrument channels form the recurring Kavach HUD signature.

The identity console keeps a persistent **responder bus** status band with QR channel and SOS route states. Full-height left-side arming panels, channel-matrix dividers, amber rail-led controls, and low-density HUD grids ensure that readiness state visually outranks the responder fields on every first-use screen.

The enrollment readiness hierarchy uses a shield-led **System Readiness Matrix** and a three-stage arming rail before any editable fields. Profile data is explicitly labelled as an **editable responder channel**, while QR, SOS link, console lock, and verification state retain the most visual authority. Repeated shield, QR, radio-link, and lock glyphs make the Kavach safety-system signature legible across identity and responder states.

The identity screen retains a **full-height responder rail** throughout the payload flow. Its persistent bus continues past the first readiness cluster with QR, SOS, lock, medical-signal, and ICE-routing telemetry, preventing long responder payloads from reading as a conventional form. Profile inputs are grouped into sequenced `ID`, `VEH`, `MED`, and `ICE` instrument channels with durable operational section breaks.

The identity arming screen follows a **three-layer cockpit hierarchy**: primary protection status, active arming step, then responder-channel detail. The full-height responder rail carries active beacon continuity, QR/SOS/lock telemetry, and bus activity rather than passive empty space. Kavach Amber remains reserved for brand, active arming, primary commands, and readiness/caution emphasis; inactive structure recedes to charcoal and grey hairlines.

The responder rail is treated as a **continuous protection spine**, not decorative negative space: it carries staged QR payload, medical matrix, ICE beacon, lockscreen shield, and SOS relay telemetry from top to bottom. Editable responder data remains visibly subordinate to channel acquisition status, active arm step, and shield-framed readiness signals. Amber is limited to the shield brand, active channel, caution state, and verify command; passive rails, payload dividers, and input structure default to charcoal, grey, and nominal telemetry.

The identity console preserves the Night Shift three-layer hierarchy at every scale: **protection state first, active arming step second, responder-channel detail third**. Background grids and passive borders stay sparse and low-contrast; only the shield, active arm step, caution/pending state, and the verify command receive full-strength Kavach Amber. Sora remains the visual owner of command headings, while JetBrains Mono carries the operational labels, channel IDs, placeholders, and system values.

The shield is a proprietary **protection glyph**: each major cockpit screen has one dominant, framed readiness shield, while smaller shield marks appear only for protection, lock, or arming states. Passive payload sections use charcoal, grey hairlines, and nominal telemetry; responder fields are instrument channels and cannot outrank the readiness matrix or active arm command.
