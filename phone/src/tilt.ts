// Reading a phone's tilt, for steering (the pilot's yoke) and for setting the pressure dial (the repairer).
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

// Sideways and forwards depend on how the phone is turned; landscape is the natural yoke.
export function tiltAxes(event: { beta: number | null; gamma: number | null }, screenAngle: number): { sideways: number; forwards: number } {
  const beta = event.beta ?? 0, gamma = event.gamma ?? 0;
  if (screenAngle === 90) return { sideways: beta, forwards: -gamma };
  if (screenAngle === 270) return { sideways: -beta, forwards: gamma };
  return { sideways: gamma, forwards: beta };
}

// Degrees of tilt from one end of the dial to the other.
export const DIAL_TILT_DEGREES = 60;

// The dial follows the tilt from where it was when tilting began: leaning forwards turns it up, back turns it down,
// and half the range either way covers the whole dial from the middle.
export function dialFromTilt(forwards: number, neutral: number, startLevel: number): number {
  return Math.round(clamp(startLevel + (forwards - neutral) / DIAL_TILT_DEGREES, 0, 1) * 100) / 100;
}
