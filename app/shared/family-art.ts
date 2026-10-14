// The family's own drawings, photo and voice takes (decision 80). They live in the Pi's data folder, never in
// the repository or the image, and every game falls back to its own outlines and tones without them.
export const PICTURES = [
  { name: 'background.png', label: 'Background photo', game: 'platformer' },
  { name: 'player.png', label: 'Player 1 drawing', game: 'platformer' },
  { name: 'player2.png', label: 'Player 2 drawing', game: 'platformer' },
] as const;
// The platformer's cues a family may record; a cue can have several takes, played in turn.
export const VOICE_CUES = ['start', 'jump', 'fall', 'diamond', 'win'] as const;
export type VoiceCue = typeof VOICE_CUES[number];
export const MAX_TAKES = 20;
// Pages kept from the scanner, numbered in the order they were kept.
export const MAX_SCANS = 200;
export const MAX_PICTURE_BYTES = 8 * 1024 * 1024;
export const MAX_TAKE_BYTES = 2 * 1024 * 1024;
export const FAMILY_ART_PATH = '/family-art';

export type FamilyFile = { name: string; bytes: number };
export type FamilyArtStatus = { files: FamilyFile[] };

// Only these names may be stored, so an upload can never reach outside the folder or replace anything else.
export function familyFileKind(name: string): 'picture' | 'take' | 'scan' | undefined {
  if (PICTURES.some(picture => picture.name === name)) return 'picture';
  const scan = /^scans\/scan-(\d{1,3})\.jpg$/.exec(name);
  if (scan && Number(scan[1]) >= 1 && Number(scan[1]) <= MAX_SCANS) return 'scan';
  const take = /^sounds\/([a-z]+)-(\d{1,2})\.(ogg|wav)$/.exec(name);
  if (take && (VOICE_CUES as readonly string[]).includes(take[1]) && Number(take[2]) >= 1 && Number(take[2]) <= MAX_TAKES) return 'take';
  return undefined;
}

// A file is what its name says by its first bytes: PNG's signature, an Ogg page, or a RIFF WAVE header.
export function looksRight(name: string, body: Uint8Array): boolean {
  const kind = familyFileKind(name);
  const starts = (bytes: number[]) => bytes.every((byte, i) => body[i] === byte);
  if (kind === 'picture') return body.length <= MAX_PICTURE_BYTES && starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (kind === 'scan') return body.length <= MAX_PICTURE_BYTES && starts([0xff, 0xd8, 0xff]);
  if (kind === 'take' && name.endsWith('.ogg')) return body.length <= MAX_TAKE_BYTES && starts([0x4f, 0x67, 0x67, 0x53]);
  if (kind === 'take') return body.length <= MAX_TAKE_BYTES && starts([0x52, 0x49, 0x46, 0x46]) && [0x57, 0x41, 0x56, 0x45].every((byte, i) => body[8 + i] === byte);
  return false;
}

// The voice takes by cue, as the platformer loads them.
export function takeListing(files: FamilyFile[]): Partial<Record<VoiceCue, string[]>> {
  const listing: Partial<Record<VoiceCue, string[]>> = {};
  for (const { name } of [...files].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))) {
    const take = /^sounds\/([a-z]+)-\d+\.(ogg|wav)$/.exec(name);
    if (take && familyFileKind(name) === 'take') (listing[take[1] as VoiceCue] ??= []).push(`${FAMILY_ART_PATH}/${name}`);
  }
  return listing;
}

// The next free take number for a cue, so a new recording never replaces an old one.
export function nextTake(files: FamilyFile[], cue: VoiceCue, extension: 'ogg' | 'wav'): string | undefined {
  const used = new Set(files.map(file => file.name.replace(/\.(ogg|wav)$/, '')));
  for (let n = 1; n <= MAX_TAKES; n++) if (!used.has(`sounds/${cue}-${n}`)) return `sounds/${cue}-${n}.${extension}`;
  return undefined;
}

// The next free scan number, so a kept scan never replaces an earlier one.
export function nextScan(files: FamilyFile[]): string | undefined {
  const used = new Set(files.map(file => file.name));
  for (let n = 1; n <= MAX_SCANS; n++) if (!used.has(`scans/scan-${n}.jpg`)) return `scans/scan-${n}.jpg`;
  return undefined;
}

// Paper becomes transparent: light, nearly grey pixels fade out, so a photographed drawing stands on its own.
// Works on RGBA bytes in place, as a canvas gives them.
export function cutOutPaper(pixels: Uint8ClampedArray): void {
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const light = Math.min(r, g, b), spread = Math.max(r, g, b) - light;
    if (spread > 40) continue;
    // Fully clear above 215, fully kept below 175, a soft edge in between.
    const alpha = Math.max(0, Math.min(1, (215 - light) / 40));
    pixels[i + 3] = Math.round(pixels[i + 3] * alpha);
  }
}

// A mono 16-bit WAV file from samples between -1 and 1, so any recording the browser can play becomes a take.
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVE');
  text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  return bytes;
}
