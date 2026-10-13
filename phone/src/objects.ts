// Recognises everyday objects held up to the phone's camera, on the phone: the picture is read by a small
// model in the browser and thrown away, and only the object's name goes on.
import { FETCH_OBJECTS, type FetchObject } from '../../shared/protocol.ts';

// A detection is only believed above this confidence (0..1).
export const MIN_SCORE = 0.5;

// The detector names things as the COCO labels do ("teddy bear"); the game only knows the objects it asks for.
export function fetchObjectFor(label: string): FetchObject | null {
  const id = label.trim().toLowerCase().replace(/\s+/g, '-');
  return FETCH_OBJECTS.find(item => item === id) ?? null;
}

export type Detection = { label: string; score: number };

// The most confident object in a frame that the game knows about.
export function bestObject(detections: Detection[]): FetchObject | null {
  let best: FetchObject | null = null;
  let bestScore = MIN_SCORE;
  for (const detection of detections) {
    const object = fetchObjectFor(detection.label);
    if (object && detection.score >= bestScore) { best = object; bestScore = detection.score; }
  }
  return best;
}

// The most confident thing in a frame, whether or not the game knows it, so the phone can say what it sees.
export function topLabel(detections: Detection[]): string | null {
  let best: Detection | undefined;
  for (const detection of detections) if (detection.label.trim() && (!best || detection.score > best.score)) best = detection;
  return best ? best.label.trim().toLowerCase() : null;
}

// An object counts once it has been the same for this many readings in a row, so one passed by does not.
export const STEADY_OBJECT_READINGS = 4;
export function steadyObject(history: (FetchObject | null)[]): FetchObject | null {
  const recent = history.slice(-STEADY_OBJECT_READINGS);
  if (recent.length < STEADY_OBJECT_READINGS || recent[0] === null) return null;
  return recent.every(object => object === recent[0]) ? recent[0] : null;
}
