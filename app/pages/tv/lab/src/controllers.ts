// The controllers experiment: everything each controller reports, drawn live. A DualSense over WebHID shows its own
// features (gyro, accelerometer, touchpad, adaptive triggers, light bar); any other gamepad shows what the Gamepad API gives.
import { BUTTONS, type Button, type DualSenseOutput, type DualSenseState, type TriggerEffect } from '#shared/dualsense.ts';

export type PadCard =
  | { kind: 'dualsense'; name: string; transport: string; state: DualSenseState | undefined; output: DualSenseOutput }
  | { kind: 'gamepad'; name: string; axes: readonly number[]; buttons: readonly number[]; rumble: 'yes' | 'no' };
export type Colours = { paper: string; ink: string; accent: string; font: string };

const LABELS: Record<Button, string> = {
  square: '□', cross: '✕', circle: '○', triangle: '△', l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', create: 'Create', options: 'Options',
  l3: 'L3', r3: 'R3', ps: 'PS', touchpad: 'Pad', mute: 'Mute', up: '↑', down: '↓', left: '←', right: '→',
};
// Full scale for the motion bars: a brisk turn of the wrist, and a firm shake.
const GYRO_SCALE = 500;
const ACCEL_SCALE = 2;

// Where each card goes: one, two side by side, or a grid of two columns.
export function layout(count: number, width: number, height: number, gap: number): { x: number; y: number; w: number; h: number }[] {
  const columns = Math.min(count, 2);
  const rows = Math.ceil(count / 2);
  const w = (width - gap * (columns + 1)) / Math.max(1, columns);
  const h = (height - gap * (rows + 1)) / Math.max(1, rows);
  return Array.from({ length: count }, (_, i) => ({ x: gap + (i % 2) * (w + gap), y: gap + Math.floor(i / 2) * (h + gap), w, h }));
}

export function drawPads(ctx: CanvasRenderingContext2D, width: number, height: number, cards: PadCard[], colours: Colours): void {
  ctx.clearRect(0, 0, width, height);
  const gap = Math.min(width, height) * 0.03;
  layout(cards.length, width, height, gap).forEach((box, i) => {
    const card = cards[i];
    ctx.save();
    ctx.translate(box.x, box.y);
    panel(ctx, box.w, box.h, colours);
    if (card.kind === 'dualsense') drawDualSense(ctx, box.w, box.h, card, colours);
    else drawGamepad(ctx, box.w, box.h, card, colours);
    ctx.restore();
  });
}

function panel(ctx: CanvasRenderingContext2D, w: number, h: number, colours: Colours) {
  ctx.fillStyle = colours.paper;
  ctx.strokeStyle = colours.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, Math.min(w, h) * 0.04);
  ctx.fill();
  ctx.stroke();
}

function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, colours: Colours, align: CanvasTextAlign = 'left', colour = colours.ink) {
  ctx.fillStyle = colour;
  ctx.font = `${Math.round(size)}px ${colours.font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawDualSense(ctx: CanvasRenderingContext2D, w: number, h: number, card: Extract<PadCard, { kind: 'dualsense' }>, colours: Colours) {
  // Everything below fits in 13 units from top to bottom.
  const u = Math.min(w / 18, h / 13);
  const pad = u * 0.6;
  const s = card.state;
  const battery = s ? `, battery ${s.battery.percent}% ${s.battery.charging}` : '';
  text(ctx, `${card.name} (${card.transport}${battery})`, pad, pad + u * 0.4, u * 0.6, colours);
  const { r, g, b } = card.output.lightbar;
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(w - pad - u * 2.4, pad, u * 2.4, u * 0.8, u * 0.4);
  ctx.fill();
  ctx.stroke();
  if (!s) {
    text(ctx, card.transport === 'bluetooth' ? 'Bluetooth reports are not read yet: use a USB cable' : 'Waiting for its first report…', w / 2, h / 2, u * 0.6, colours, 'center');
    return;
  }

  // Sticks and triggers.
  const top = pad + u * 1.6;
  const radius = u * 1.5;
  stick(ctx, pad + radius, top + radius + u * 0.4, radius, s.left, s.buttons.l3, 'L', colours);
  stick(ctx, pad + radius * 3 + u * 0.6, top + radius + u * 0.4, radius, s.right, s.buttons.r3, 'R', colours);
  const barX = pad + radius * 4 + u * 1.4;
  trigger(ctx, barX, top, u * 0.7, radius * 2 + u * 0.4, s.l2, 'L2', card.output.l2.mode, colours);
  trigger(ctx, barX + u * 1.4, top, u * 0.7, radius * 2 + u * 0.4, s.r2, 'R2', card.output.r2.mode, colours);

  // The touchpad, with each finger.
  const tx = barX + u * 3.2;
  const tw = Math.max(u * 3, w - tx - pad);
  const th = Math.min(radius * 2 + u * 0.4, tw * 0.45);
  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(tx, top, tw, th, u * 0.3);
  // A click of the touchpad shades it, leaving the fingers visible on top.
  if (s.buttons.touchpad) {
    ctx.fillStyle = colours.ink;
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.stroke();
  for (const touch of s.touches) {
    ctx.fillStyle = colours.accent;
    ctx.beginPath();
    ctx.arc(tx + touch.x * tw, top + touch.y * th, u * 0.35, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(touch.id), tx + touch.x * tw, top + touch.y * th, u * 0.4, colours, 'center', colours.paper);
  }
  text(ctx, `${s.touches.length} finger${s.touches.length === 1 ? '' : 's'}`, tx, top + th + u * 0.4, u * 0.45, colours);

  // Every button.
  const buttonsTop = top + radius * 2 + u * 1.4;
  const perRow = 10;
  const bw = (w - pad * 2) / perRow;
  BUTTONS.forEach((name, i) => {
    const x = pad + (i % perRow) * bw;
    const y = buttonsTop + Math.floor(i / perRow) * u * 1.1;
    const on = s.buttons[name];
    ctx.fillStyle = on ? colours.accent : 'transparent';
    ctx.strokeStyle = colours.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x + 2, y, bw - 4, u * 0.9, u * 0.45);
    ctx.fill();
    ctx.stroke();
    text(ctx, LABELS[name], x + bw / 2, y + u * 0.45, u * 0.45, colours, 'center', on ? colours.paper : colours.ink);
  });

  // Motion: degrees a second and g, centred on zero.
  const motionTop = buttonsTop + u * 2.6;
  const columnW = (w - pad * 3) / 2;
  const rows: [string, number, number][][] = [
    [['Gyro x (pitch)', s.gyro.x, GYRO_SCALE], ['Gyro y (yaw)', s.gyro.y, GYRO_SCALE], ['Gyro z (roll)', s.gyro.z, GYRO_SCALE]],
    [['Accel x', s.accel.x, ACCEL_SCALE], ['Accel y', s.accel.y, ACCEL_SCALE], ['Accel z', s.accel.z, ACCEL_SCALE]],
  ];
  rows.forEach((column, c) => column.forEach(([label, value, scale], i) => {
    const unitWord = c === 0 ? '°/s' : 'g';
    centredBar(ctx, pad + c * (columnW + pad), motionTop + i * u * 0.9, columnW, u * 0.6, value / scale, `${label} ${value.toFixed(c === 0 ? 0 : 2)} ${unitWord}`, colours);
  }));
  const { left, right } = card.output.rumble;
  text(ctx, `Rumble ${Math.round(left * 100)}% / ${Math.round(right * 100)}%, player lights ${card.output.player || 'off'}, mic light ${card.output.micLed}`,
    pad, motionTop + u * 3, u * 0.45, colours);
}

function stick(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, at: { x: number; y: number }, pressed: boolean, label: string, colours: Colours) {
  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 2;
  ctx.fillStyle = pressed ? colours.accent : 'transparent';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
  ctx.globalAlpha = 0.3;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = pressed ? colours.paper : colours.accent;
  ctx.beginPath();
  ctx.arc(cx + at.x * r, cy + at.y * r, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `${label} ${at.x.toFixed(2)}, ${at.y.toFixed(2)}`, cx, cy + r + r * 0.25, r * 0.22, colours, 'center');
}

// `effect` is the adaptive trigger effect the Dev lab page set, shown under the trigger's name.
function trigger(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, value: number, label: string, effect: TriggerEffect['mode'], colours: Colours) {
  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = colours.accent;
  ctx.fillRect(x, y, w, h * value);
  ctx.save();
  ctx.translate(x + w / 2, y + h + w * 0.6);
  text(ctx, label, 0, 0, w * 0.5, colours, 'center');
  if (effect !== 'off') text(ctx, effect, 0, w * 0.6, w * 0.35, colours, 'center', colours.accent);
  ctx.restore();
}

function centredBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, value: number, label: string, colours: Colours) {
  const clamped = Math.max(-1, Math.min(1, value));
  const barX = x + w * 0.45;
  const barW = w * 0.55;
  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(barX, y, barW, h);
  ctx.fillStyle = colours.accent;
  const mid = barX + barW / 2;
  ctx.fillRect(Math.min(mid, mid + clamped * barW / 2), y, Math.abs(clamped) * barW / 2, h);
  text(ctx, label, x, y + h / 2, h * 0.75, colours);
}

function drawGamepad(ctx: CanvasRenderingContext2D, w: number, h: number, card: Extract<PadCard, { kind: 'gamepad' }>, colours: Colours) {
  const u = Math.min(w / 18, h / 12);
  const pad = u * 0.6;
  text(ctx, `${card.name}${card.rumble === 'yes' ? ', can rumble' : ''}`, pad, pad + u * 0.4, u * 0.55, colours);
  const columnW = (w - pad * 3) / 2;
  card.axes.slice(0, 8).forEach((value, i) => {
    centredBar(ctx, pad + (i % 2) * (columnW + pad), pad + u * 1.6 + Math.floor(i / 2) * u * 0.9, columnW, u * 0.6, value, `Axis ${i} ${value.toFixed(2)}`, colours);
  });
  const buttonsTop = pad + u * 2 + Math.ceil(Math.min(8, card.axes.length) / 2) * u * 0.9;
  const perRow = 10;
  const bw = (w - pad * 2) / perRow;
  card.buttons.forEach((value, i) => {
    const x = pad + (i % perRow) * bw;
    const y = buttonsTop + Math.floor(i / perRow) * u * 1.1;
    ctx.strokeStyle = colours.ink;
    ctx.lineWidth = 1.5;
    ctx.fillStyle = colours.accent;
    ctx.beginPath();
    ctx.roundRect(x + 2, y, bw - 4, u * 0.9, u * 0.45);
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillRect(x + 2, y, (bw - 4) * value, u * 0.9);
    ctx.restore();
    text(ctx, String(i), x + bw / 2, y + u * 0.45, u * 0.45, colours, 'center');
  });
}
