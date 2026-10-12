import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, cleanName, createSession, parseCommand } from '../src/session.ts';

test('a new session waits for the director with unnamed players', () => {
  const session = createSession();

  assert.deepEqual(session, { phase: 'waiting', round: 0, names: ['', '', '', ''] });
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
  const playing = { phase: 'playing' as const, round: 3, names: ['Ada', '', '', ''] };

  const stopped = applyCommand(playing, { type: 'stop' });

  assert.deepEqual(stopped, { phase: 'waiting', round: 3, names: ['Ada', '', '', ''] });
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
