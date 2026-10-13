import test from 'node:test';
import assert from 'node:assert/strict';
import { drawIcon } from '../src/deck-icons.ts';
import { deckLayout } from '../src/deck-layout.ts';
import { applyCommand, createSession } from '../src/session.ts';
import type { Session } from '../../shared/protocol.ts';

function press(session: Session, key: number): Session {
  const command = deckLayout(session)[key].command;
  return command ? applyCommand(session, command) : session;
}

test('the platformer deck starts, stops and switches game', () => {
  const session = createSession();

  const started = press(session, 0);
  const stopped = press(started, 1);
  const switched = press(stopped, 2);

  assert.equal(started.phase, 'playing');
  assert.equal(stopped.phase, 'waiting');
  assert.equal(switched.game, 'firefly');
});

test('the Firefly Jar deck toggles rain and the owl and releases fireflies', () => {
  const session = press(press(createSession(), 2), 0);

  const directed = press(press(press(press(session, 1), 2), 3), 3);

  assert.deepEqual(directed.firefly, { rain: true, owl: false, only: null, releases: 1 });
});

test('the colour key steps through every colour and back to any', () => {
  const session = press(createSession(), 2);

  const colours = [1, 2, 3, 4, 5].reduce<(string | null)[]>((seen, count) => {
    const pressed = Array.from({ length: count }).reduce<Session>(state => press(state, 4), session);
    return [...seen, pressed.firefly.only];
  }, []);

  assert.deepEqual(colours, ['gold', 'blue', 'pink', 'green', null]);
});

test('releasing fireflies does nothing before the round starts', () => {
  const session = press(createSession(), 2);

  const pressed = press(session, 1);

  assert.equal(pressed.firefly.releases, 0);
});

test('every icon fills a whole key with RGB pixels', () => {
  const icons = deckLayout(press(createSession(), 2)).map(key => key.icon);

  const sizes = icons.map(icon => drawIcon(icon, 80).length);

  assert.deepEqual(sizes, icons.map(() => 80 * 80 * 3));
});

test('the Firefly Jar game key moves on to the cockpit, whose swap key hands over the controls', () => {
  const firefly = press(createSession(), 2);

  const cockpit = press(firefly, 5);
  const swapped = press(cockpit, 1);

  assert.equal(cockpit.game, 'cockpit');
  assert.equal(cockpit.cockpit.pilot, 'left');
  assert.equal(swapped.cockpit.pilot, 'right');
});

test('the cockpit deck draws every key, and its game key returns to the platformer', () => {
  const cockpit = press(press(createSession(), 2), 5);
  const keys = deckLayout(applyCommand(cockpit, { type: 'start' }));

  const sizes = keys.map(key => drawIcon(key.icon, 72).length);

  assert.deepEqual(sizes, keys.map(() => 72 * 72 * 3));
  assert.deepEqual(keys[2].command, { type: 'cockpit-horn' });
  assert.deepEqual(keys[5].command, { type: 'select-game', game: 'platformer' });
});

test('as the repairer\'s colour panel, the cockpit deck tightens parts in four colours', () => {
  const cockpit = applyCommand(press(press(createSession(), 2), 5), { type: 'start' });

  const keys = deckLayout(cockpit, 'colour-panel');

  assert.deepEqual(keys.slice(0, 4).map(key => key.command), ['red', 'yellow', 'green', 'blue'].map(colour => ({ type: 'cockpit-repair', action: { kind: 'tighten', colour } })));
  assert.deepEqual(keys.map(key => drawIcon(key.icon, 72).length), keys.map(() => 72 * 72 * 3));
});
