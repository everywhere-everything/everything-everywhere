// Times the live picture from the room to the TV: the TV flashes a square between light and dark, the phone films
// it, and the time from each flash to the first frame that shows it is the delay. It includes the camera, the phone's
// encoding, the Wi-Fi and the TV's decoding, but not the time the TV's own screen takes to show a frame.
export type Shade = 'light' | 'dark';

// Brightness must differ this much between the light and dark frames before a flash can be told apart.
const MIN_CONTRAST = 40;
// The first flashes only teach the timer how light and dark look through this camera.
const WARM_UP = 2;
// A flash not seen within this long is missed: the phone was not pointed at the square.
const GIVE_UP_MS = 3000;

export class DelayTimer {
  private darkest = Infinity;
  private lightest = -Infinity;
  private pending: { shade: Shade; at: number } | undefined;
  private flashes = 0;
  readonly delays: number[] = [];
  missed = 0;

  flash(shade: Shade, at: number): void {
    if (this.pending && this.flashes > WARM_UP) this.missed++;
    this.flashes++;
    this.pending = { shade, at };
  }

  // A frame's brightness (0 to 255) as the TV received it; answers the delay when this frame shows the last flash.
  sample(brightness: number, at: number): number | undefined {
    this.darkest = Math.min(this.darkest, brightness);
    this.lightest = Math.max(this.lightest, brightness);
    const pending = this.pending;
    if (!pending) return undefined;
    if (at - pending.at > GIVE_UP_MS) {
      if (this.flashes > WARM_UP) this.missed++;
      this.pending = undefined;
      return undefined;
    }
    if (this.lightest - this.darkest < MIN_CONTRAST) return undefined;
    const shade: Shade = brightness > (this.darkest + this.lightest) / 2 ? 'light' : 'dark';
    if (shade !== pending.shade || at < pending.at) return undefined;
    this.pending = undefined;
    if (this.flashes <= WARM_UP) return undefined;
    const delay = at - pending.at;
    this.delays.push(delay);
    return delay;
  }

  middle(): number | undefined {
    if (!this.delays.length) return undefined;
    const sorted = [...this.delays].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }
}

// The average brightness of RGBA pixels, weighted as the eye sees.
export function brightness(pixels: Uint8ClampedArray): number {
  let total = 0;
  for (let i = 0; i < pixels.length; i += 4) total += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
  return pixels.length ? total / (pixels.length / 4) : 0;
}
