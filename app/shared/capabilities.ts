// What games need and what devices offer (docs/proposals/mix-and-match.md). A game asks for capabilities;
// each kind of device declares the ones it can provide and how well, while keeping its own specific features.
export const CAPABILITIES = [
  'steer2d', 'press', 'pick-colour', 'dial', 'sense-colour', 'sense-object', 'private-screen', 'haptic', 'light', 'speak', 'listen', 'music', 'parent',
  // Paper the children can hold, and paper into the games.
  'print', 'scan',
  // A camera a player carries around the house, its picture shown on the TV (Madscan, decision 91).
  'roam-camera',
] as const;
export type Capability = typeof CAPABILITIES[number];

export const DEVICE_KINDS = [
  'tv', 'pi', 'dualsense', 'gamepad', 'keyboard', 'mouse', 'phone', 'pico-panel', 'stream-deck', 'music-keyboard', 'wiim', 'webcam', 'printer', 'scanner', 'parent',
] as const;
export type DeviceKind = typeof DEVICE_KINDS[number];

// `quality` ranks devices for the same capability: 3 is the best way to play, 1 works but is a stand-in.
export type Offer = { capability: Capability; quality: 1 | 2 | 3; notes?: string };
export type Manifest = {
  name: string; offers: Offer[];
  // How the platform knows it is there: seen by the TV page, by the server, or only declared by the family.
  detected: 'tv' | 'server' | 'declared';
  needs?: string;
};

export const MANIFESTS: Record<DeviceKind, Manifest> = {
  tv: { name: 'TV', detected: 'server', offers: [{ capability: 'private-screen', quality: 1, notes: 'only with a no-peeking rule' }] },
  pi: { name: 'Raspberry Pi', detected: 'server', offers: [{ capability: 'speak', quality: 2, notes: 'Piper, offline' }] },
  dualsense: {
    name: 'PS5 controller (DualSense)', detected: 'tv', needs: 'USB cable to the Pi',
    offers: [
      { capability: 'steer2d', quality: 3, notes: 'stick, or tilt' }, { capability: 'press', quality: 3 },
      { capability: 'pick-colour', quality: 2, notes: 'face buttons: △ green, ○ red, ✕ blue, □ yellow' },
      { capability: 'dial', quality: 2, notes: 'L2 trigger' }, { capability: 'haptic', quality: 3 }, { capability: 'light', quality: 2 },
      { capability: 'sense-colour', quality: 1, notes: 'hold R1 and press the colour: on trust' },
      { capability: 'listen', quality: 2, notes: 'built-in microphone, hold the mute button' },
    ],
  },
  gamepad: { name: 'Other gamepad', detected: 'tv', offers: [{ capability: 'steer2d', quality: 2 }, { capability: 'press', quality: 2 }, { capability: 'pick-colour', quality: 1, notes: 'face buttons' }] },
  keyboard: {
    name: 'Keyboard', detected: 'declared', offers: [
      { capability: 'steer2d', quality: 1, notes: 'arrow keys' }, { capability: 'press', quality: 2 },
      { capability: 'pick-colour', quality: 1, notes: 'keys 1 to 4' }, { capability: 'dial', quality: 1, notes: '[ and ]' },
    ],
  },
  mouse: { name: 'Mouse', detected: 'declared', offers: [{ capability: 'steer2d', quality: 1 }, { capability: 'press', quality: 1 }] },
  phone: {
    name: 'Phone (phone app)', detected: 'server', needs: 'the home certificate for the camera and tilt',
    offers: [
      { capability: 'private-screen', quality: 3 }, { capability: 'pick-colour', quality: 2, notes: 'big colour buttons' },
      { capability: 'dial', quality: 2, notes: 'slider or tilt' }, { capability: 'sense-colour', quality: 3, notes: 'camera, read on the phone' },
      { capability: 'sense-object', quality: 3, notes: 'camera, recognised on the phone' },
      { capability: 'roam-camera', quality: 3, notes: 'camera to the TV, once a parent allows it' },
      { capability: 'steer2d', quality: 2, notes: 'tilt the phone' }, { capability: 'haptic', quality: 1, notes: 'vibration, not on iPhone' },
    ],
  },
  'pico-panel': { name: 'Pico button panel', detected: 'server', needs: 'Wi-Fi and a battery pack', offers: [{ capability: 'pick-colour', quality: 3, notes: 'real buttons' }, { capability: 'light', quality: 3, notes: 'NeoPixels' }, { capability: 'haptic', quality: 1, notes: 'vibration motor, if fitted' }] },
  'stream-deck': { name: 'Stream Deck', detected: 'server', needs: 'USB to the Pi', offers: [{ capability: 'press', quality: 3 }, { capability: 'pick-colour', quality: 2, notes: 'four keys turn into colours' }] },
  'music-keyboard': {
    name: 'Music keyboard (MIDI)', detected: 'server', needs: 'USB to the Pi',
    offers: [{ capability: 'dial', quality: 3, notes: 'a knob or the mod wheel, or a key from low to high' }],
  },
  wiim: { name: 'Spotify speaker', detected: 'server', needs: 'Spotify linked', offers: [{ capability: 'music', quality: 3 }] },
  webcam: { name: 'Webcam', detected: 'declared', offers: [{ capability: 'sense-colour', quality: 2, notes: 'not wired up yet' }] },
  printer: {
    name: 'Printer', detected: 'server', needs: 'on the home network, with IPP Everywhere (most printers since about 2015)',
    offers: [{ capability: 'print', quality: 3, notes: 'A4 pages: cards, sheets to draw on, clues, maps' }],
  },
  scanner: {
    name: 'Scanner', detected: 'server', needs: 'on the home network, with eSCL or AirScan (most network scanners)',
    offers: [{ capability: 'scan', quality: 3, notes: 'drawings and sheets from the glass, flat and evenly lit; kept only when a parent says so' }],
  },
  parent: { name: 'A parent at the director', detected: 'server', offers: [{ capability: 'parent', quality: 1 }, { capability: 'sense-colour', quality: 1, notes: 'confirms what was shown' }, { capability: 'sense-object', quality: 1, notes: 'confirms what was shown' }, { capability: 'press', quality: 1 }] },
};

// What a family has: declared items (with how many) and places in the home, plus what is connected now.
export type InventoryItem = { kind: DeviceKind; count: number; note: string };
export type Place = { name: string; note: string };
export type Inventory = { items: InventoryItem[]; places: Place[] };
// Live counts by kind, as the server and the TV page see them.
export type Connected = Partial<Record<DeviceKind, number>>;
