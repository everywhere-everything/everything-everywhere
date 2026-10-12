import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, cleanName, createSession, parseCommand } from '../src/session.ts';

test('a new session waits for the director with unnamed players', () => {
  const session = createSession();

  assert.equal(session.phase, 'waiting');
  assert.equal(session.round, 0);
  assert.deepEqual(session.names, ['', '', '', '']);
});

test('starting plays a new round, and starting again begins another', () => {
  const session = createSession();

  const first = applyCommand(session, { type: 'start' });
  const again = applyCommand(first, { type: 'start' });

  assert.equal(first.phase, 'playing');
  assert.equal(first.round, 1);
  assert.equal(again.round, 2);
});

test('stopping returns to the waiting screen and keeps the names', () => {
  const playing = { ...createSession(), phase: 'playing' as const, round: 3, names: ['Ada', '', '', ''] };

  const stopped = applyCommand(playing, { type: 'stop' });

  assert.equal(stopped.phase, 'waiting');
  assert.deepEqual(stopped.names, ['Ada', '', '', '']);
});

test('renaming one player leaves the others alone', () => {
  const session = createSession();

  const renamed = applyCommand(session, { type: 'rename', slot: 1, name: 'Ben' });

  assert.deepEqual(renamed.names, ['', 'Ben', '', '']);
  assert.deepEqual(session.names, ['', '', '', '']);
});

test('names are trimmed to one short printable line', () => {
  const messy = '  Ada\n\u0007 Lovelace-Byron the Third  ';

  const name = cleanName(messy);

  assert.equal(name, 'Ada Lovelace-Byr');
});

test('malformed commands are ignored', () => {
  const inputs = [null, 'start', { type: 'explode' }, { type: 'rename', slot: 4, name: 'x' }, { type: 'rename', slot: 1.5, name: 'x' }, { type: 'rename', slot: 0 }];

  const parsed = inputs.map(parseCommand);

  assert.deepEqual(parsed, inputs.map(() => undefined));
});

test('rename commands carry a cleaned name', () => {
  const raw = { type: 'rename', slot: 2, name: ' Cleo ', extra: true };

  const command = parseCommand(raw);

  assert.deepEqual(command, { type: 'rename', slot: 2, name: 'Cleo' });
});

test('choosing another game waits at its start screen and keeps the names', () => {
  const playing = { ...createSession(), phase: 'playing' as const, round: 2, names: ['Ada', '', '', ''] };

  const switched = applyCommand(playing, { type: 'select-game', game: 'firefly' });

  assert.equal(switched.game, 'firefly');
  assert.equal(switched.phase, 'waiting');
  assert.deepEqual(switched.names, ['Ada', '', '', '']);
});

test('the director pulls the Firefly Jar levers, and a new round resets them', () => {
  const session = createSession();

  const directed = [
    { type: 'firefly-rain', on: true }, { type: 'firefly-owl', on: true },
    { type: 'firefly-only', colour: 'blue' }, { type: 'firefly-release' }, { type: 'firefly-release' },
  ].map(parseCommand).reduce((state, command) => applyCommand(state, command!), session);
  const restarted = applyCommand(directed, { type: 'start' });

  assert.deepEqual(directed.firefly, { rain: true, owl: true, only: 'blue', releases: 2 });
  assert.deepEqual(restarted.firefly, { rain: false, owl: false, only: null, releases: 0 });
});

test('unknown games and colours are ignored', () => {
  const inputs = [{ type: 'select-game', game: 'chess' }, { type: 'firefly-only', colour: 'purple' }, { type: 'firefly-rain', on: 'yes' }];

  const parsed = inputs.map(parseCommand);

  assert.deepEqual(parsed, [undefined, undefined, undefined]);
});
