# Hardware vocabulary — exact affordances matter

## First test rig

### Raspberry Pi 5 + TV
Host world state, presentation, local network and device connections. Validate performance and actual HDMI/audio/browser runtime. Do not assume all model inference can run locally.

### DualSense controller
Potential affordances include sticks, face/shoulder buttons, touchpad position/gesture, gyroscope/accelerometer, rumble/haptics, adaptive triggers and light bar. **Actual OS/driver/library support must be tested**; do not promise full functionality on Linux without proof. Examples: tilt to balance a ship, trace a sigil on touchpad, haptic feedback for proximity, trigger resistance for a fictional mechanism.

### Stream Deck Mini
Six **individually addressable LCD keys** whose symbols can change with narrative context. Not merely six fixed buttons. Examples: a key morphs from lantern to key; icons become an alien alphabet; pressing combinations forms spells. Validate SDK, Linux device access and display update latency.

### Webcam
Camera-based observation of paper drawings, household-object arrangements, constructions and gestures. Use local CV for geometry where feasible; AI can interpret fictional semantics. Handle lighting, camera placement, occlusion and uncertainty; obtain parental consent for capture.

## Future devices

- Phones: join via local PWA QR code; private clues, touch, camera, microphone and (browser-dependent) motion sensors. Secure contexts/HTTPS and iOS permission behavior need testing.
- Raspberry Pi Pico WH: custom circuits, switches, LEDs and sensors with electrical safety checks.
- Headphones: private audio clues and asymmetric roles.
- Other controllers, lights and sensors: contribute through adapters with rich, device-specific manifests.

## Capability description model (concept)

Each device advertises: identity, input/output features, dynamic affordances, limitations, permission requirements, calibration state, latency class and tested support. This allows AI to invent interactions across devices without treating them as interchangeable generic controls.

## DualSense over Bluetooth (researched 2026-10-12, not tested)

Since the PS5 system update of 17 September 2025, a DualSense stores up to four pairings: hold PS plus a face button for five seconds to pair a slot, and PS plus that button to switch. The Pi could take a slot without unpairing the PS5. On the Pi, Linux `hid-playstation` supports Bluetooth, but browser input, rumble and light bar over Bluetooth are unverified; the controller speaker is USB-only there; and the Pi 5 shares one radio between Bluetooth and 2.4 GHz Wi-Fi, so 5 GHz Wi-Fi is preferable if latency appears. Switching the controller back to the PS5 looks like a disconnect and pauses the game. Sources: [PlayStation Blog](https://blog.playstation.com/2025/07/23/new-ps5-system-update-beta-previews-dualsense-wireless-controller-pairing-across-multiple-devices), [Gematsu](https://www.gematsu.com/2025/09/ps5-system-software-update-launches-september-17-adds-dualsense-wireless-controller-pairing-across-multiple-devices-power-saver).
