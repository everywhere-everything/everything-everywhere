// What every experiment on the TV's lab page is made of, and small helpers they share.
import type { DirectorLink } from '#shared/director-link.ts';
import type { DualSenses } from '#devices/controllers/dualsense-hid.ts';
import type { Lab, LabEvent } from '#shared/lab.ts';
import type { Session, Status } from '#shared/protocol.ts';

export type Context = {
  link: DirectorLink;
  pads: DualSenses;
  // While the preflight runs it holds the controllers' lights and rumble.
  preflightActive: () => boolean;
  // The latest status the Pi sent, with its devices, music and paper.
  status: () => Status | undefined;
  // Tells the Dev lab page what the TV did.
  tell: (text: string) => void;
};

// An experiment draws into its own `root`. It is made the first time it is opened and kept while the page is open.
export type Experiment = {
  root: HTMLElement;
  // Each session message while the experiment is showing.
  update?(lab: Lab, session: Session): void;
  frame?(time: number): void;
  event?(event: LabEvent, at: number): void;
  status?(status: Status): void;
  leave?(): void;
};

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

export type Colours = { paper: string; ink: string; accent: string; sky: string; font: string };
export function readColours(): Colours {
  const style = getComputedStyle(document.documentElement);
  const value = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return { paper: value('--paper', '#141a33'), ink: value('--ink', '#f4efe1'), accent: value('--accent', '#f2b33d'), sky: value('--sky', '#0b1026'), font: value('--font', 'sans-serif') };
}

// A canvas that keeps its pixels matched to its size on screen.
export function fit(canvas: HTMLCanvasElement): { width: number; height: number } {
  const rect = canvas.getBoundingClientRect();
  const [width, height] = [Math.round(rect.width * devicePixelRatio), Math.round(rect.height * devicePixelRatio)];
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  return { width, height };
}

// The newest lines at the top, each with how long ago it happened.
export class EventLog {
  readonly root = el('ol', 'log');
  private lines: { text: string; at: number }[] = [];
  private readonly keep: number;

  constructor(keep = 12) {
    this.keep = keep;
  }

  add(text: string): void {
    this.lines = [{ text, at: performance.now() }, ...this.lines].slice(0, this.keep);
    this.draw();
  }

  clear(): void {
    this.lines = [];
    this.draw();
  }

  private draw() {
    this.root.replaceChildren(...this.lines.map((line, i) => {
      const item = el('li', i === 0 ? 'newest' : '', line.text);
      return item;
    }));
  }
}

// Remembers a counter's first value, then says whether each later value is newer: something asked for before the
// page opened is old news.
export class Counter {
  private seen: number | undefined;

  isNew(value: number): boolean {
    const fresh = this.seen !== undefined && value > this.seen;
    this.seen = value;
    return fresh;
  }
}
