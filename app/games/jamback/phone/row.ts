// Reads things lined up in front of the phone's camera as a row for Jamback: left to right, a gap for a rest.
// Only the names of the kinds of sound and their order leave the phone; the picture is thrown away.
import { MAX_ROW } from '#shared/protocol.ts';
import type { ThingSound, ThingStep } from '#shared/protocol.ts';
import { MIN_SCORE } from '../../../pages/phone/src/objects.ts';

// How each kind of thing the detector knows (its COCO labels) sounds. Anything else it names is a mystery.
const SOUNDS: Record<string, ThingSound> = {
  cup: 'ring', bowl: 'ring', bottle: 'ring', 'wine glass': 'ring', vase: 'ring', spoon: 'ring', fork: 'ring',
  'teddy bear': 'thump', backpack: 'thump', handbag: 'thump', suitcase: 'thump',
  book: 'snap', laptop: 'snap', remote: 'snap', 'cell phone': 'snap', keyboard: 'snap', mouse: 'snap', scissors: 'snap', clock: 'snap',
  banana: 'bounce', apple: 'bounce', orange: 'bounce', carrot: 'bounce', broccoli: 'bounce', donut: 'bounce', 'sports ball': 'bounce',
};
// People, pets and the furniture the row stands on are not part of it.
const NOT_THINGS = new Set([
  'person', 'cat', 'dog', 'bird', 'dining table', 'chair', 'couch', 'bed', 'tv', 'potted plant', 'refrigerator', 'oven', 'sink',
  'toilet', 'microwave', 'bench',
]);

export const soundFor = (label: string): ThingSound | null => {
  const name = label.trim().toLowerCase();
  if (!name || NOT_THINGS.has(name)) return null;
  return SOUNDS[name] ?? 'mystery';
};

// A detection with where it sits across the picture: `left` and `width` as shares of the picture's width.
export type Seen = { label: string; score: number; left: number; width: number };

// The row, left to right, with what the camera took each thing for. A gap wider than the things either side of
// it is a rest; at most eight steps.
export function readLine(seen: Seen[]): { step: ThingStep; label: string | null }[] {
  const things = seen
    .filter(item => item.score >= MIN_SCORE && soundFor(item.label))
    .sort((a, b) => (a.left + a.width / 2) - (b.left + b.width / 2));
  const line: { step: ThingStep; label: string | null }[] = [];
  for (const [i, item] of things.entries()) {
    const before = things[i - 1];
    if (before && item.left - (before.left + before.width) > (before.width + item.width) / 2) line.push({ step: 'rest', label: null });
    line.push({ step: soundFor(item.label)!, label: item.label.trim().toLowerCase() });
  }
  return line.slice(0, MAX_ROW);
}

export const readRow = (seen: Seen[]): ThingStep[] => readLine(seen).map(item => item.step);

// A row counts once the camera has read the same one this many times in a row (about a second), so a hand
// reaching in to move a thing does not change the song halfway.
export const STEADY_ROW_READINGS = 4;
export function steadyRow(history: ThingStep[][]): ThingStep[] | null {
  const recent = history.slice(-STEADY_ROW_READINGS);
  if (recent.length < STEADY_ROW_READINGS || recent[0].length === 0) return null;
  const key = recent[0].join(' ');
  return recent.every(row => row.join(' ') === key) ? recent[0] : null;
}
