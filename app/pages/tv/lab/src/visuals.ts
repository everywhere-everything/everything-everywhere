// Scenes and looks: each game's own picture under a look the Dev lab page sets (time of day, weather, light, a title
// card), without changing the family's look or starting a round. The scenes are drawn by the games' own code.
import { LookLayer } from '#shared/look.ts';
import { freshJamback } from '#shared/jamback.ts';
import type { Game, Session } from '#shared/protocol.ts';
import type { Visual } from '#shared/lab.ts';
import { createWorld as cockpitWorld } from '../../games/cockpit/src/world.ts';
import { render as cockpitScene } from '../../games/cockpit/src/render.ts';
import { createWorld as fireflyWorld, stepWorld as stepFireflies } from '../../games/firefly/src/world.ts';
import { render as fireflyScene } from '../../games/firefly/src/render.ts';
import { createWorld as platformerWorld } from '../../games/platformer/src/world.ts';
import { render as platformerScene } from '../../games/platformer/src/render.ts';
import { createView as jambackView, render as jambackScene } from '../../games/jamback/src/render.ts';
import { el, fit, type Experiment } from './kit.ts';

// Every game draws at this size; the lab scales it to the screen.
const WIDTH = 1280;
const HEIGHT = 720;
const CALM_FIREFLIES = { rain: false, owl: false, only: null, releases: 0 };

export function visualsExperiment(): Experiment {
  const root = el('section', 'experiment');
  const canvas = el('canvas');
  const caption = el('p', 'caption');
  root.append(canvas, caption);
  const ctx = canvas.getContext('2d')!;
  const scene = document.createElement('canvas');
  scene.width = WIDTH;
  scene.height = HEIGHT;
  const sceneCtx = scene.getContext('2d')!;
  const look = new LookLayer();
  let visual: Visual | undefined;
  let sky = '#141a33';
  let worlds = { cockpit: cockpitWorld(1), firefly: fireflyWorld(1), platformer: platformerWorld(), jamback: jambackView() };

  function draw(game: Game, time: number) {
    if (game === 'cockpit') cockpitScene(sceneCtx, worlds.cockpit, { pilotName: '', hornUntil: 0, now: time, best: 0, sky, mission: '', notice: null });
    else if (game === 'firefly') {
      worlds.firefly = stepFireflies(worlds.firefly, {}, CALM_FIREFLIES);
      fireflyScene(sceneCtx, worlds.firefly, CALM_FIREFLIES, []);
    } else if (game === 'platformer') platformerScene(sceneCtx, worlds.platformer, []);
    else jambackScene(sceneCtx, worlds.jamback, freshJamback(), undefined, 'waiting');
  }

  return {
    root,
    update(lab, session: Session) {
      if (visual?.scene !== lab.visual.scene) worlds = { cockpit: cockpitWorld(1), firefly: fireflyWorld(1), platformer: platformerWorld(), jamback: jambackView() };
      visual = lab.visual;
      sky = session.world.palette.sky;
      const { timeOfDay, weather, light, title } = visual.look;
      caption.textContent = `${visual.scene}: ${timeOfDay}, ${weather}, ${light}${title ? `, title "${title}"` : ''}`;
    },
    frame(time) {
      if (!visual) return;
      draw(visual.scene, time);
      look.draw(sceneCtx, visual.look, time);
      const { width, height } = fit(canvas);
      const scale = Math.min(width / WIDTH, height / HEIGHT);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(scene, (width - WIDTH * scale) / 2, (height - HEIGHT * scale) / 2, WIDTH * scale, HEIGHT * scale);
    },
  };
}
