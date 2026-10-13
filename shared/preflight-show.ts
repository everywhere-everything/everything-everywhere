// The preflight on the TV, drawn over whichever game is open: the world's sky and motif, a row of stations
// for the devices taking part, and the spark travelling between them. The TV also holds the controllers,
// so it lights, numbers and rumbles them in turn. The server decides the steps; this only shows them.
import type { DirectorLink } from './director-link.ts';
import type { DualSense } from './dualsense-hid.ts';
import { QUIET_OUTPUT, type DualSenseOutput } from './dualsense.ts';
import { drawMotif } from './motif.ts';
import { Narrator } from './narrator.ts';
import { t } from './i18n.ts';
import { finaleSentence, wakeSentence } from './phrases.ts';
import { CONTROLLER_TURN_MS, MAX_CONTROLLER_TURNS, currentPart, rgb, type Preflight, type PreflightPart } from './preflight.ts';
import type { Session } from './protocol.ts';
import { playTune } from './tune.ts';
import { FONT_STACKS } from './worlds.ts';

const SPARK_TRAVEL_MS = 700;
const FADE_MS = 600;
const OTHER_PADS = /dualsense|wireless controller|054c/i;

export class PreflightShow {
  private readonly link: DirectorLink;
  private readonly dualsenses: () => DualSense[];
  private readonly canvas: HTMLCanvasElement;
  private readonly narrator: Narrator;
  private session: Session | undefined;
  private shownStep = -1;
  private stepAt = 0;
  private rumbled = new Set<number>();

  // `dualsenses` are the controllers the game holds over WebHID; other controllers rumble through the Gamepad API.
  constructor(link: DirectorLink, dualsenses: () => DualSense[] = () => []) {
    this.link = link;
    this.dualsenses = dualsenses;
    this.narrator = new Narrator(() => link.session);
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'preflight';
    this.canvas.setAttribute('aria-hidden', 'true');
    Object.assign(this.canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '1000', pointerEvents: 'none', display: 'none', opacity: '0' });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.canvas.style.transition = `opacity ${FADE_MS}ms`;
    document.body.append(this.canvas);
    link.watch(session => this.update(session));
  }

  // While true the game leaves the controllers' lights and rumble to the preflight.
  active(): boolean {
    return this.session?.phase === 'preflight' && Boolean(this.session.preflight);
  }

  private update(session: Session) {
    const was = this.active();
    this.session = session;
    if (!this.active()) {
      if (was) this.end();
      return;
    }
    if (!was) {
      this.canvas.style.display = 'block';
      requestAnimationFrame(time => { this.canvas.style.opacity = '1'; this.frame(time); });
    }
    const preflight = session.preflight!;
    if (preflight.step !== this.shownStep) {
      this.shownStep = preflight.step;
      this.stepAt = performance.now();
      this.rumbled.clear();
      this.enter(currentPart(preflight)!, session);
    }
  }

  private end() {
    this.canvas.style.display = 'none';
    this.canvas.style.opacity = '0';
    this.shownStep = -1;
    for (const pad of this.dualsenses()) pad.set(QUIET_OUTPUT);
  }

  private enter(part: PreflightPart, session: Session) {
    const pads = this.dualsenses().length + this.gamepads().length;
    switch (part) {
      case 'tv':
        this.narrator.sayText(wakeSentence(session.language, session.world.name));
        setTimeout(() => playTune(), 1400);
        this.link.send({ type: 'preflight-ack', part: 'tv' });
        break;
      case 'controllers':
        if (pads) this.link.send({ type: 'preflight-ack', part: 'controllers' });
        break;
      case 'finale':
        playTune('finale');
        this.narrator.sayText(finaleSentence(session.language));
        for (const pad of this.gamepads()) void pad.vibrationActuator?.playEffect('dual-rumble', { duration: 600, strongMagnitude: 0.7, weakMagnitude: 0.7 }).catch(() => {});
        break;
    }
  }

  private gamepads(): Gamepad[] {
    const held = this.dualsenses().length > 0;
    return (navigator.getGamepads?.() ?? []).filter((pad): pad is Gamepad => Boolean(pad?.connected) && !(held && OTHER_PADS.test(pad!.id)));
  }

  private frame(time: number) {
    if (!this.active() || !this.session) return;
    this.controllers(time, this.session);
    this.draw(time, this.session);
    requestAnimationFrame(next => this.frame(next));
  }

  // Each controller's turn: its light fills with the world's colour, the rumble rolls from left to right and
  // the player lights show its number. After its turn it keeps a soft glow and its number until the finale.
  private controllers(time: number, session: Session) {
    const preflight = session.preflight!;
    const part = currentPart(preflight);
    const reached = preflight.steps.findIndex(step => step.part === 'controllers');
    if (reached < 0 || reached > preflight.step) return;
    const [r, g, b] = rgb(session.world.palette.accent);
    const light = (level: number) => ({ r: r * level, g: g * level, b: b * level });
    const elapsed = time - this.stepAt;
    const turn = part === 'controllers' ? Math.floor(elapsed / CONTROLLER_TURN_MS) : MAX_CONTROLLER_TURNS;
    const within = (elapsed % CONTROLLER_TURN_MS) / CONTROLLER_TURN_MS;
    const dualsenses = this.dualsenses().slice(0, MAX_CONTROLLER_TURNS);
    dualsenses.forEach((pad, i) => {
      const player = i + 1;
      let output: DualSenseOutput = { ...QUIET_OUTPUT, player, lightbar: light(0.25) };
      if (part === 'finale') {
        output = { ...QUIET_OUTPUT, player, lightbar: light(1), rumble: elapsed < 700 ? { left: 0.6, right: 0.6 } : { left: 0, right: 0 } };
      } else if (i === turn) {
        output = {
          ...QUIET_OUTPUT, player, lightbar: light(Math.min(1, within * 3)),
          rumble: { left: within < 0.45 ? 0.7 : 0, right: within >= 0.35 && within < 0.8 ? 0.7 : 0 },
          r2: { mode: 'resistance', start: 0.1, force: 0.6 },
        };
      } else if (i > turn) {
        output = QUIET_OUTPUT;
      }
      pad.set(output);
    });
    // Controllers without WebHID only rumble, once on their turn.
    this.gamepads().forEach((pad, j) => {
      const i = dualsenses.length + j;
      if (part !== 'controllers' || i !== turn || this.rumbled.has(i) || i >= MAX_CONTROLLER_TURNS) return;
      this.rumbled.add(i);
      void pad.vibrationActuator?.playEffect('dual-rumble', { duration: 500, strongMagnitude: 0.7, weakMagnitude: 0.5 }).catch(() => {});
    });
  }

  private draw(time: number, session: Session) {
    const canvas = this.canvas;
    const width = Math.round(canvas.clientWidth), height = Math.round(canvas.clientHeight);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { palette, motif, type, name } = session.world;
    const preflight = session.preflight!;
    const part = currentPart(preflight)!;
    const elapsed = time - this.stepAt;
    ctx.clearRect(0, 0, width, height);
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, palette.sky);
    sky.addColorStop(1, palette.paper);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    drawMotif(ctx, motif, { ink: palette.ink, accent: palette.accent }, time, width, height);

    const font = FONT_STACKS[type];
    ctx.textAlign = 'center';
    ctx.fillStyle = palette.ink;
    ctx.font = `700 ${Math.round(height * 0.05)}px ${font}`;
    ctx.fillText(t('preflight.label'), width / 2, height * 0.14);
    ctx.font = `700 ${Math.round(height * 0.09)}px ${font}`;
    ctx.fillText(caption(part, name), width / 2, height * 0.3);

    const stations = stationsOf(preflight, width, height);
    const radius = height * 0.045;
    ctx.font = `600 ${Math.round(height * 0.028)}px ${font}`;
    stations.forEach(({ part: stationPart, x, y, index }) => {
      const result = stationPart === 'finale' ? undefined : preflight.results[stationPart];
      const now = index === preflight.step;
      const past = index < preflight.step || part === 'finale';
      ctx.lineWidth = Math.max(2, radius * 0.12);
      ctx.strokeStyle = palette.ink;
      ctx.fillStyle = result === 'answered' ? palette.accent : palette.paper;
      ctx.globalAlpha = past || now ? 1 : 0.4;
      ctx.beginPath(); ctx.arc(x, y, radius * (now ? 1 + 0.08 * Math.sin(time / 160) : 1), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (result === 'answered') tick(ctx, x, y, radius, palette.paper);
      else if (past) { ctx.fillStyle = palette.ink; ctx.fillText('–', x, y + radius * 0.35); }
      ctx.fillStyle = palette.ink;
      ctx.fillText(t(`preflight.part.${stationPart}`), x, y + radius * 2.1);
      ctx.globalAlpha = 1;
    });

    // The spark: flies from the last station to this one, then circles it. At the finale it fills the screen.
    const here = stations.find(station => station.index === preflight.step);
    const before = stations.find(station => station.index === preflight.step - 1) ?? { x: width / 2, y: height * 0.3 };
    if (part === 'finale') {
      const grow = Math.min(1, elapsed / 900);
      const burst = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * grow);
      burst.addColorStop(0, palette.accent);
      burst.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.7 * (1 - Math.max(0, (elapsed - 1500) / 2000));
      ctx.fillStyle = burst;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    } else if (here) {
      const travel = Math.min(1, elapsed / SPARK_TRAVEL_MS);
      const ease = 1 - (1 - travel) ** 3;
      const orbit = travel < 1 ? 0 : radius * 1.5;
      const x = before.x + (here.x - before.x) * ease + Math.cos(time / 250) * orbit;
      const y = before.y + (here.y - before.y) * ease - Math.sin(Math.PI * ease) * height * 0.12 + Math.sin(time / 250) * orbit;
      spark(ctx, x, y, radius * 0.6, palette.accent);
    }
  }
}

function caption(part: PreflightPart, world: string): string {
  if (part === 'tv') return t('preflight.tv', { world });
  if (part === 'finale') return t('preflight.finale');
  return t(`preflight.part.${part}`);
}

function stationsOf(preflight: Preflight, width: number, height: number) {
  const shown = preflight.steps.map((step, index) => ({ part: step.part, index })).filter(station => station.part !== 'finale');
  const gap = width / (shown.length + 1);
  return shown.map((station, i) => ({ ...station, x: gap * (i + 1), y: height * 0.62 }));
}

function tick(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = r * 0.22;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - r * 0.4, y); ctx.lineTo(x - r * 0.1, y + r * 0.32); ctx.lineTo(x + r * 0.45, y - r * 0.35); ctx.stroke();
}

function spark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.25, colour);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
}
