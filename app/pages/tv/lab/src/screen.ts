// The TV screen: where its edges are and what it crops, how it shows colour, every world side by side, and how
// smoothly it moves. Chosen on the Dev lab page.
import type { ScreenTest } from '#shared/lab.ts';
import { drawMotif } from '#shared/motif.ts';
import { BUILT_IN_WORLDS, FONT_STACKS, type World } from '#shared/worlds.ts';
import { el, fit, readColours, type Experiment } from './kit.ts';

// TVs may crop the picture's edges; broadcast keeps action within 3.5% of each edge and words within 5%.
const ACTION_SAFE = 0.035;
const TITLE_SAFE = 0.05;
const BARS = ['#ffffff', '#ffff00', '#00ffff', '#00ff00', '#ff00ff', '#ff0000', '#0000ff', '#000000'];
// The four colours of the real buttons and parts, as the printed pages use them.
const PART_COLOURS = { red: '#d6403a', yellow: '#f0be32', green: '#50a55f', blue: '#466ed2' };
const GREYS = 11;
const SWEEP_MS = 2000;

export function screenExperiment(): Experiment {
  const root = el('section', 'experiment');
  const canvas = el('canvas');
  root.append(canvas);
  const ctx = canvas.getContext('2d')!;
  let test: ScreenTest = 'edges';
  let worlds: World[] = BUILT_IN_WORLDS;
  // Frame times for the frame rate and for spotting dropped frames in the motion test.
  const gaps: number[] = [];
  let last = 0;
  let dropped = 0;

  function text(value: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = 'left', font = readColours().font) {
    ctx.fillStyle = colour;
    ctx.font = `${Math.round(size)}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  function edges(width: number, height: number) {
    const colours = readColours();
    ctx.fillStyle = colours.sky;
    ctx.fillRect(0, 0, width, height);
    // A one-pixel line on the very edge, then the action and title safe areas.
    ctx.strokeStyle = colours.accent;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
    for (const [inset, label] of [[ACTION_SAFE, 'action safe (3.5%)'], [TITLE_SAFE, 'title safe (5%)']] as const) {
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = colours.ink;
      ctx.strokeRect(width * inset, height * inset, width * (1 - inset * 2), height * (1 - inset * 2));
      ctx.setLineDash([]);
      text(label, width * inset + 10, height * inset + 18, height * 0.022, colours.ink);
    }
    // Arrows pointing at each edge: if one is cut off, the TV crops.
    const arrow = height * 0.03;
    ctx.fillStyle = colours.accent;
    for (const [x, y, dx, dy] of [[width / 2, 0, 0, 1], [width / 2, height, 0, -1], [0, height / 2, 1, 0], [width, height / 2, -1, 0]]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx * arrow * 2 - dy * arrow, y + dy * arrow * 2 - dx * arrow);
      ctx.lineTo(x + dx * arrow * 2 + dy * arrow, y + dy * arrow * 2 + dx * arrow);
      ctx.fill();
    }
    const fps = gaps.length ? Math.round(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)) : 0;
    const lines = [
      `Page ${innerWidth} × ${innerHeight} CSS pixels, ${devicePixelRatio}× device pixels`,
      `Screen ${screen.width} × ${screen.height}, drawn at ${width} × ${height}`,
      `${fps} frames a second`,
      'If an arrow at the edge is cut off, the TV crops the picture: turn on "just scan" or "screen fit" in its settings.',
    ];
    lines.forEach((line, i) => text(line, width / 2, height / 2 + (i - 1.5) * height * 0.05, height * (i === 3 ? 0.022 : 0.032), colours.ink, 'center'));
  }

  function colours(width: number, height: number) {
    const world = readColours();
    const barHeight = height * 0.45;
    BARS.forEach((colour, i) => { ctx.fillStyle = colour; ctx.fillRect((i * width) / BARS.length, 0, width / BARS.length + 1, barHeight); });
    for (let i = 0; i < GREYS; i++) {
      const level = Math.round((i / (GREYS - 1)) * 255);
      ctx.fillStyle = `rgb(${level}, ${level}, ${level})`;
      ctx.fillRect((i * width) / GREYS, barHeight, width / GREYS + 1, height * 0.15);
      text(String(level), ((i + 0.5) * width) / GREYS, barHeight + height * 0.075, height * 0.02, level > 128 ? '#000' : '#fff', 'center');
    }
    const swatches: [string, string][] = [...Object.entries(PART_COLOURS), ['paper', world.paper], ['ink', world.ink], ['accent', world.accent], ['sky', world.sky]];
    const top = barHeight + height * 0.15;
    swatches.forEach(([name, colour], i) => {
      ctx.fillStyle = colour;
      ctx.fillRect((i * width) / swatches.length, top, width / swatches.length + 1, height - top);
      text(name, ((i + 0.5) * width) / swatches.length, height - height * 0.05, height * 0.025, '#fff', 'center');
    });
  }

  function worldCards(width: number, height: number, time: number) {
    ctx.fillStyle = readColours().sky;
    ctx.fillRect(0, 0, width, height);
    const columns = Math.min(4, worlds.length);
    const rows = Math.ceil(worlds.length / columns);
    const gap = height * 0.02;
    const w = (width - gap * (columns + 1)) / columns;
    const h = (height - gap * (rows + 1)) / rows;
    worlds.forEach((world, i) => {
      const x = gap + (i % columns) * (w + gap);
      const y = gap + Math.floor(i / columns) * (h + gap);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, h * 0.05);
      ctx.clip();
      ctx.fillStyle = world.palette.sky;
      ctx.fillRect(x, y, w, h);
      ctx.translate(x, y);
      drawMotif(ctx, world.motif, { ink: world.palette.ink, accent: world.palette.accent }, time, w, h);
      ctx.fillStyle = world.palette.paper;
      ctx.fillRect(w * 0.08, h * 0.55, w * 0.84, h * 0.36);
      text(world.name, w / 2, h * 0.66, Math.min(h * 0.07, w * 0.075), world.palette.ink, 'center', FONT_STACKS[world.type]);
      text(`${world.theme} · ${world.type} · ${world.shape}`, w / 2, h * 0.76, Math.min(h * 0.045, w * 0.045), world.palette.ink, 'center', FONT_STACKS[world.type]);
      ctx.fillStyle = world.palette.accent;
      ctx.fillRect(w * 0.3, h * 0.83, w * 0.4, h * 0.04);
      ctx.restore();
    });
  }

  function motion(width: number, height: number, time: number) {
    const colours = readColours();
    ctx.fillStyle = colours.sky;
    ctx.fillRect(0, 0, width, height);
    const x = ((time % SWEEP_MS) / SWEEP_MS) * width;
    ctx.fillStyle = colours.ink;
    ctx.fillRect(x - width * 0.01, 0, width * 0.02, height * 0.7);
    // A ball on a circle, for judging judder in both directions.
    const angle = (time / SWEEP_MS) * Math.PI * 2;
    ctx.fillStyle = colours.accent;
    ctx.beginPath();
    ctx.arc(width / 2 + Math.cos(angle) * height * 0.25, height * 0.35 + Math.sin(angle) * height * 0.25, height * 0.04, 0, Math.PI * 2);
    ctx.fill();
    text(`${dropped} frames late since this test opened. A smooth bar and ball mean the TV keeps up.`, width / 2, height * 0.85, height * 0.03, colours.ink, 'center');
  }

  return {
    root,
    update(lab, session) {
      if (lab.screen !== test) dropped = 0;
      test = lab.screen;
      // The family's own active world shows beside the built-in ones.
      worlds = BUILT_IN_WORLDS.some(world => world.id === session.world.id) ? BUILT_IN_WORLDS : [...BUILT_IN_WORLDS, session.world];
    },
    frame(time) {
      if (last) {
        const gap = time - last;
        gaps.push(gap);
        if (gaps.length > 60) gaps.shift();
        const usual = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
        if (test === 'motion' && gaps.length > 10 && gap > usual * 1.5) dropped++;
      }
      last = time;
      const { width, height } = fit(canvas);
      if (test === 'edges') edges(width, height);
      else if (test === 'colours') colours(width, height);
      else if (test === 'worlds') worldCards(width, height, time);
      else motion(width, height, time);
    },
  };
}
