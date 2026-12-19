// A Madscan round on the TV: it ends when every egg is found or the time runs out.
import { allFound, type MadscanDirection } from '#games/madscan/madscan.ts';

export type Ending = 'won' | 'time-up';

export function ending(madscan: MadscanDirection, elapsedSeconds: number, seconds: number): Ending | undefined {
  if (allFound(madscan)) return 'won';
  return elapsedSeconds >= seconds ? 'time-up' : undefined;
}

// Minutes and seconds left, as the TV shows them: 4:05.
export function clock(secondsLeft: number): string {
  const whole = Math.max(0, Math.ceil(secondsLeft));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export const newlyFound = (before: readonly number[], after: readonly number[]) => after.filter(card => !before.includes(card));
