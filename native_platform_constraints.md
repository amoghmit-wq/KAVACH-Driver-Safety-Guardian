# Kavach Native Passive-Driving Capability Constraints

**Research date:** 2026-08-19

## Android

Android can support a visible, user-approved driving session with a foreground service, which must display a status-bar notification while it performs an operation that remains noticeable to the user. Its `NotificationManager` includes notification-policy access and automatic Do Not Disturb rule APIs; implementation must check and request the user-granted policy access before attempting DND behavior. Background location and service type declarations are also subject to current Android permission and foreground-service requirements.

Sources: [Android foreground services overview](https://developer.android.com/develop/background-work/services/fgs); [Android NotificationManager reference](https://developer.android.com/reference/android/app/NotificationManager).

## iOS

iOS can deliver background location updates after explicit location authorization and the relevant background-mode capability, but the operating system may suspend apps to preserve battery life. Apple requires developers to explain background updates to people who grant Always authorization. Apple’s Focus APIs let an authorized app read the user’s Focus status and participate in communication-notification behavior; they do not offer general third-party control to turn Driving Focus or Do Not Disturb on and off programmatically.

Sources: [Apple background location updates](https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background); [Apple communication notifications and Focus status](https://developer.apple.com/documentation/usernotifications/handling-communication-notifications-and-focus-status-updates).

## Implementation Decision Needed

The only path that can attempt app-managed DND automation is an Android-first native implementation with explicit user-granted notification-policy access. An iOS build should provide opt-in background location, its own notifications, and a guided user handoff to Driving Focus rather than claiming system DND control.
