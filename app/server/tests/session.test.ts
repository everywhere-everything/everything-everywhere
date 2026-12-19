import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, cleanName, createSession, familyOf, parseCommand, restoreSession } from '../src/session.ts';
import { QUIET_OUTPUT } from '#devices/controllers/dualsense.ts';
import { pageFor } from '#shared/director-link.ts';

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

test('a new round resets the cockpit levers; asking to swap seats changes no device roles', () => {
  const session = [{ type: 'cockpit-swap' }, { type: 'cockpit-break' }, { type: 'cockpit-break' }, { type: 'cockpit-fix' }]
    .map(parseCommand).reduce((state, command) => applyCommand(state, command!), createSession());

  const restarted = applyCommand(session, { type: 'start' });

  assert.deepEqual(session.cockpit, { pilot: 'left', breaks: 2, fixes: 1, swaps: 1, breakKind: null });
  assert.deepEqual(restarted.cockpit, { pilot: 'left', breaks: 0, fixes: 0, swaps: 0 });
});

test('repair actions are checked before they reach the TV', () => {
  const inputs = [
    { type: 'cockpit-repair', action: { kind: 'tighten', colour: 'red' } },
    { type: 'cockpit-repair', action: { kind: 'dial', level: 1.7 } },
    { type: 'cockpit-repair', action: { kind: 'part', colour: 'purple' } },
    { type: 'cockpit-repair', action: { kind: 'part', colour: 'teal' } },
    { type: 'cockpit-repair', action: { kind: 'tighten', colour: 'purple' } },
    { type: 'cockpit-repair', action: { kind: 'hammer' } },
    { type: 'cockpit-feedback', feeling: 'meh' },
  ];

  const parsed = inputs.map(parseCommand);

  assert.deepEqual(parsed, [
    { type: 'cockpit-repair', action: { kind: 'tighten', colour: 'red' } },
    { type: 'cockpit-repair', action: { kind: 'dial', level: 1 } },
    { type: 'cockpit-repair', action: { kind: 'part', colour: 'purple' } },
    undefined, undefined, undefined, undefined,
  ]);
});

test('phones say which seat they are in; the panel needs no seat', () => {
  const inputs = [{ type: 'hello', device: 'phone', seat: 'right' }, { type: 'hello', device: 'phone', seat: 'back' }, { type: 'hello', device: 'panel' }];

  const parsed = inputs.map(parseCommand);

  assert.deepEqual(parsed, [{ type: 'hello', device: 'phone', seat: 'right' }, undefined, { type: 'hello', device: 'panel' }]);
});

test('the TV view of the engine is clamped and an unknown fault is dropped', () => {
  const raw = { type: 'cockpit-view', view: { state: 'flying', fault: { kind: 'melted', colour: 'red' }, closeness: 3, malfunction: 9, dial: 4, repair: { n: 3, outcome: 'nothing' }, rings: 2, secondsLeft: 70, best: 9 } };

  const parsed = parseCommand(raw);

  assert.deepEqual(parsed, { type: 'cockpit-view', view: { state: 'flying', fault: null, fuse: null, wreck: null, closeness: 1, malfunction: 3, dial: 1, repair: { n: 3, outcome: 'nothing' }, rings: 2, secondsLeft: 70, best: 9 } });
  assert.equal(parseCommand({ type: 'cockpit-view', view: { state: 'crashed', fault: null, closeness: null, malfunction: 0, repair: { n: 1, outcome: 'smashed' } } })?.type, 'cockpit-view');
});

test('the platformer level is set by a command, kept through a new round, and saved with the family', () => {
  const session = applyCommand(createSession(), parseCommand({ type: 'platformer-level', level: 3 })!);

  const next = applyCommand(session, { type: 'start' });
  const restored = restoreSession(familyOf(next));

  assert.equal(next.platformerLevel, 3);
  assert.equal(restored.platformerLevel, 3);
  assert.equal(createSession().platformerLevel, 1);
  assert.equal((parseCommand({ type: 'platformer-level', level: 40 }) as { level: number }).level, 6);
  assert.equal(parseCommand({ type: 'platformer-level', level: 'two' }), undefined);
});

test('the cockpit level is set by a command, kept through a new round, and saved with the family', () => {
  const session = applyCommand(createSession(), parseCommand({ type: 'cockpit-level', level: 3 })!);

  const next = applyCommand(session, { type: 'start' });
  const restored = restoreSession(familyOf(next));

  assert.equal(next.cockpitLevel, 3);
  assert.equal(restored.cockpitLevel, 3);
  assert.equal((parseCommand({ type: 'cockpit-level', level: 40 }) as { level: number }).level, 6);
  assert.equal(parseCommand({ type: 'cockpit-level', level: 'two' }), undefined);
});

test('a break may name the kind of breakdown, and an unknown kind breaks anything', () => {
  const chosen = applyCommand(createSession(), parseCommand({ type: 'cockpit-break', kind: 'pressure' })!);
  const unknown = parseCommand({ type: 'cockpit-break', kind: 'melted' });

  assert.equal(chosen.cockpit.breaks, 1);
  assert.equal(chosen.cockpit.breakKind, 'pressure');
  assert.deepEqual(unknown, { type: 'cockpit-break' });
});

test('voice and music settings survive a change of game', () => {
  const session = [{ type: 'voice-narrator', narrator: 'off' }, { type: 'voice-engine', engine: 'piper' }, { type: 'music-auto', auto: 'off' }]
    .map(parseCommand).reduce((state, command) => applyCommand(state, command!), createSession());

  const switched = applyCommand(session, { type: 'select-game', game: 'cockpit' });

  assert.deepEqual(switched.voice, { narrator: 'off', engine: 'piper' });
  assert.deepEqual(switched.music, { auto: 'off' });
});

test('music commands only accept Spotify tracks and sane volumes', () => {
  const track = 'spotify:track:aaaaaaaaaaaaaaaaaaaaaa';
  const inputs = [
    { type: 'music-keep', song: { uri: track, title: 'Clair de lune', artist: 'Debussy', mood: 'calm' } },
    { type: 'music-keep', song: { uri: 'https://evil.example', title: 'X' } },
    { type: 'music-forget', uri: track, list: 'banned' }, { type: 'music-forget', uri: track, list: 'everything' },
    { type: 'music-volume', percent: 140 }, { type: 'music-play', uri: 'spotify:playlist:37i9dQZF1DX0XUsuxWHRQd' }, { type: 'voice-engine', engine: 'siri' },
  ];

  const parsed = inputs.map(parseCommand);

  assert.deepEqual(parsed, [
    { type: 'music-keep', song: { uri: track, title: 'Clair de lune', artist: 'Debussy', mood: 'calm' } }, undefined,
    { type: 'music-forget', uri: track, list: 'banned' }, undefined,
    { type: 'music-volume', percent: 100 }, undefined, undefined,
  ]);
});

test('the inventory keeps known device kinds once each, with sane counts and places', () => {
  const raw = {
    type: 'inventory-set',
    inventory: {
      items: [{ kind: 'dualsense', count: 2, note: 'one with a long cable' }, { kind: 'dualsense', count: 9 }, { kind: 'jetpack', count: 1 }, { kind: 'phone', count: 400 }],
      places: [{ name: 'Behind the sofa', note: 'the engine room' }, { name: '' }],
    },
  };

  const parsed = parseCommand(raw);

  assert.deepEqual(parsed, {
    type: 'inventory-set',
    inventory: {
      items: [{ kind: 'dualsense', count: 2, note: 'one with a long cable' }, { kind: 'phone', count: 20, note: '' }],
      places: [{ name: 'Behind the sofa', note: 'the engine room' }],
    },
  });
});

test('devices may say they showed their preflight part, but only the server moves the preflight on', () => {
  const ack = parseCommand({ type: 'preflight-ack', part: 'phone' });
  const finale = parseCommand({ type: 'preflight-ack', part: 'finale' });
  const set = parseCommand({ type: 'preflight-set', preflight: { parts: [], steps: [], step: 0, results: {} } });
  const done = parseCommand({ type: 'preflight-done' });

  assert.deepEqual(ack, { type: 'preflight-ack', part: 'phone' });
  assert.equal(finale, undefined);
  assert.equal(set, undefined);
  assert.equal(done, undefined);
});

test('a stop during the preflight goes back to waiting', () => {
  const preflight = applyCommand(createSession(), { type: 'preflight-set', preflight: { parts: ['tv'], steps: [{ part: 'together', ms: 1 }], step: 0, results: { tv: 'silent' } } });

  const stopped = applyCommand(preflight, { type: 'stop' });

  assert.equal(preflight.phase, 'preflight');
  assert.equal(stopped.phase, 'waiting');
  assert.equal(stopped.preflight, null);
});

test('the language is chosen by the director, survives a change of game and a restart, and refuses unknown languages', () => {
  const english = parseCommand({ type: 'set-language', language: 'en' });
  const unknown = parseCommand({ type: 'set-language', language: 'klingon' });

  const chosen = applyCommand(createSession(), english!);
  const switched = applyCommand(chosen, { type: 'select-game', game: 'cockpit' });
  const restored = restoreSession(familyOf(switched));

  assert.equal(createSession().language, 'nl');
  assert.equal(unknown, undefined);
  assert.equal(switched.language, 'en');
  assert.equal(restored.language, 'en');
  assert.equal(restoreSession({ game: 'platformer', names: [], voice: null, music: null, language: 'xx' }).language, 'nl');
});

test('a new Machine Room shows the welcome screen, and a family saved before it existed does not', () => {
  const fresh = createSession();

  const older = restoreSession({ game: 'cockpit', names: [], voice: null, music: null });
  const welcoming = restoreSession(familyOf(fresh));

  assert.equal(fresh.welcome, 'showing');
  assert.equal(older.welcome, 'done');
  assert.equal(welcoming.welcome, 'showing');
});

test('getting started can be marked done and the welcome screen shown again', () => {
  const command = parseCommand({ type: 'welcome', welcome: 'done' })!;

  const done = applyCommand(createSession(), command);
  const again = applyCommand(done, parseCommand({ type: 'welcome', welcome: 'showing' })!);

  assert.equal(done.welcome, 'done');
  assert.equal(again.welcome, 'showing');
  assert.equal(parseCommand({ type: 'welcome', welcome: 'maybe' }), undefined);
});

test('Jamback commands are accepted only with a known colour, part, member or thing', () => {
  const messages = [
    { type: 'jamback-colour', colour: 'blue' },
    { type: 'jamback-part', part: 'break' },
    { type: 'jamback-slot', slot: 'tune', state: 'on' },
    { type: 'jamback-thing', sound: 'boing' },
    { type: 'jamback-thing', sound: 'bounce' },
    { type: 'jamback-clear', slot: 'thing-2' },
    { type: 'jamback-slot', slot: 'tune', state: true },
    { type: 'jamback-row', slot: 'thing-1', steps: ['ring', 'ring', 'bounce'] },
    { type: 'jamback-row', slot: 'thing-3', steps: ['ring'] },
  ];

  const parsed = messages.map(message => parseCommand(message));

  assert.deepEqual(parsed, [messages[0], messages[1], messages[2], undefined, messages[4], messages[5], undefined, messages[7], undefined]);
});

test('a new round of Jamback starts from the beat alone in yellow', () => {
  const session = applyCommand(createSession(), { type: 'select-game', game: 'jamback' });
  const changed = [
    { type: 'jamback-colour', colour: 'red' },
    { type: 'jamback-slot', slot: 'bass', state: 'on' },
    { type: 'jamback-thing', sound: 'ring' },
  ] as const;
  const played = changed.reduce((state, command) => applyCommand(state, command), applyCommand(session, { type: 'start' }));

  const again = applyCommand(played, { type: 'start' });

  assert.equal(played.jamback.colour, 'red');
  assert.equal(again.jamback.colour, 'yellow');
  assert.equal(again.jamback.slots.bass, 'off');
  assert.equal(again.jamback.things['thing-1'], null);
});

test('opening the lab stops a round in play and starts the controllers quiet', () => {
  const playing = applyCommand(createSession(), { type: 'start' });

  const lab = applyCommand(playing, { type: 'lab-open', experiment: 'controllers' });

  assert.equal(playing.phase, 'playing');
  assert.equal(lab.phase, 'waiting');
  assert.equal(lab.lab?.experiment, 'controllers');
  assert.deepEqual(lab.lab?.pad, QUIET_OUTPUT);
});

test('the lab\'s settings and sounds change nothing while the lab is closed', () => {
  const closed = createSession();
  const loud = { ...QUIET_OUTPUT, rumble: { left: 1, right: 1 } };

  const padded = applyCommand(closed, { type: 'lab-pad', output: loud });
  const sounded = applyCommand(closed, { type: 'lab-sound', sound: { kind: 'tune' } });

  assert.equal(padded, closed);
  assert.equal(sounded, closed);
});

test('each sound asked for in the lab is a new cue, even the same sound twice', () => {
  const lab = applyCommand(createSession(), { type: 'lab-open', experiment: 'preflight-sound' });

  const once = applyCommand(lab, { type: 'lab-sound', sound: { kind: 'tune' } });
  const twice = applyCommand(once, { type: 'lab-sound', sound: { kind: 'tune' } });

  assert.deepEqual(once.lab?.cue, { n: 1, sound: { kind: 'tune' } });
  assert.deepEqual(twice.lab?.cue, { n: 2, sound: { kind: 'tune' } });
});

test('a preflight in the lab ends back at waiting, without starting a round', () => {
  const lab = applyCommand(createSession(), { type: 'lab-open', experiment: 'preflight-sound' });
  const preflight = applyCommand(lab, { type: 'preflight-set', preflight: { parts: ['tv'], steps: [{ part: 'together', ms: 1 }], step: 0, results: { tv: 'silent' } } });

  const done = applyCommand(preflight, { type: 'preflight-done' });

  assert.equal(done.phase, 'waiting');
  assert.equal(done.round, 0);
  assert.equal(done.preflight, null);
});

test('a start skipping the lab\'s preflight closes the lab and begins a round', () => {
  const lab = applyCommand(createSession(), { type: 'lab-open', experiment: 'preflight-sound' });

  const started = applyCommand(lab, { type: 'start' });

  assert.equal(started.lab, null);
  assert.equal(started.phase, 'playing');
  assert.equal(started.round, 1);
});

test('choosing another game keeps the lab open and does not bring back the welcome screen', () => {
  const setUp = applyCommand(createSession(), { type: 'welcome', welcome: 'done' });
  const lab = applyCommand(setUp, { type: 'lab-open', experiment: 'controllers' });

  const cockpit = applyCommand(lab, { type: 'select-game', game: 'cockpit' });

  assert.equal(cockpit.welcome, 'done');
  assert.equal(cockpit.lab?.experiment, 'controllers');
});

test('the lab is never saved with the family', () => {
  const lab = applyCommand(createSession(), { type: 'lab-open', experiment: 'controllers' });

  const restored = restoreSession(familyOf(lab));

  assert.equal('lab' in familyOf(lab), false);
  assert.equal(restored.lab, null);
});

test('only known experiments open the lab', () => {
  const known = parseCommand({ type: 'lab-open', experiment: 'controllers' });
  const unknown = parseCommand({ type: 'lab-open', experiment: 'laser' });

  assert.deepEqual(known, { type: 'lab-open', experiment: 'controllers' });
  assert.equal(unknown, undefined);
});

test('the TV shows the lab while it is open, before the welcome screen and the game', () => {
  const fresh = createSession();
  const lab = { ...fresh, lab: { experiment: 'controllers' as const, pad: QUIET_OUTPUT, cue: null } };
  const setUp = { ...fresh, welcome: 'done' as const, game: 'cockpit' as const };

  assert.equal(pageFor(lab), 'lab');
  assert.equal(pageFor(fresh), 'welcome');
  assert.equal(pageFor(setUp), 'cockpit');
});

test('switching experiments keeps the lab\'s other settings', () => {
  const lab = applyCommand(createSession(), { type: 'lab-open', experiment: 'stream-deck' });
  const keyed = applyCommand(lab, { type: 'lab-deck-key', index: 2, key: { kind: 'fill', colour: '#ff0000' } });

  const switched = applyCommand(keyed, { type: 'lab-open', experiment: 'pico-panel' });

  assert.deepEqual(switched.lab?.deck.keys[2], { kind: 'fill', colour: '#ff0000' });
  assert.deepEqual(switched.lab?.deck.keys[0], { kind: 'blank' });
});

test('a parent answers each ask once, and the answer stays until the next ask', () => {
  const lab = applyCommand(createSession(), { type: 'lab-open', experiment: 'parent' });
  const asked = applyCommand(lab, { type: 'lab-parent-ask', ask: { kind: 'colour', colour: 'red' } });

  const answered = applyCommand(asked, { type: 'lab-parent-answer', answer: 'yes' });
  const again = applyCommand(answered, { type: 'lab-parent-answer', answer: 'no' });
  const next = applyCommand(again, { type: 'lab-parent-ask', ask: { kind: 'object', object: 'cup' } });

  assert.deepEqual(answered.lab?.ask, { kind: 'colour', colour: 'red', n: 1, answer: 'yes' });
  assert.equal(again, answered);
  assert.deepEqual(next.lab?.ask, { kind: 'object', object: 'cup', n: 2, answer: 'waiting' });
});

test('asking the panel or the phones to buzz counts up, so each ask is new', () => {
  const lab = applyCommand(createSession(), { type: 'lab-open', experiment: 'pico-panel' });

  const twice = applyCommand(applyCommand(lab, { type: 'lab-pico-buzz' }), { type: 'lab-pico-buzz' });
  const phones = applyCommand(lab, { type: 'lab-phone-buzz' });

  assert.equal(twice.lab?.pico.buzz, 2);
  assert.equal(phones.lab?.phoneBuzz, 1);
});

test('lab commands from a page are checked like any other', () => {
  const look = { timeOfDay: 'night', weather: 'snow', light: 'cool', title: null };

  const visual = parseCommand({ type: 'lab-visual', visual: { scene: 'firefly', look } });
  const badScene = parseCommand({ type: 'lab-visual', visual: { scene: 'chess', look } });
  const badKey = parseCommand({ type: 'lab-deck-key', index: 99, key: { kind: 'blank' } });
  const badColour = parseCommand({ type: 'lab-pico', colour: 'red', pattern: 'solid' });
  const badNote = parseCommand({ type: 'lab-midi-note', note: 200 });

  assert.deepEqual(visual, { type: 'lab-visual', visual: { scene: 'firefly', look } });
  assert.equal(badScene, undefined);
  assert.equal(badKey, undefined);
  assert.equal(badColour, undefined);
  assert.equal(badNote, undefined);
});

test('the people who may play are cleaned, kept once each, and come back after a restart', () => {
  const parsed = parseCommand({ type: 'people-set', people: [{ name: ' Max ', title: 'in-title' }, { name: 'max', title: 'in-title' }, { name: '', title: 'in-title' }, { name: 'Mum', title: 'not-in-title' }] });
  const session = applyCommand(createSession(), parsed!);

  const restored = restoreSession(familyOf(session));

  assert.deepEqual(parsed, { type: 'people-set', people: [{ name: 'Max', title: 'in-title' }, { name: 'Mum', title: 'not-in-title' }] });
  assert.deepEqual(restored.people, session.people);
});

test('a director says who is directing, by a cleaned name, or nobody', () => {
  const named = parseCommand({ type: 'director-who', person: ' Max ' });
  const nobody = parseCommand({ type: 'director-who', person: null });
  const blank = parseCommand({ type: 'director-who', person: '  ' });

  assert.deepEqual(named, { type: 'director-who', person: 'Max' });
  assert.deepEqual(nobody, { type: 'director-who', person: null });
  assert.equal(blank, undefined);
});

test('choosing another game keeps the people and who sits in each slot', () => {
  const withPeople = applyCommand(createSession(), { type: 'people-set', people: [{ name: 'Finn', title: 'in-title' }] });
  const seated = applyCommand(withPeople, { type: 'rename', slot: 1, name: 'Finn' });

  const cockpit = applyCommand(seated, { type: 'select-game', game: 'cockpit' });

  assert.deepEqual(cockpit.people, [{ name: 'Finn', title: 'in-title' }]);
  assert.equal(cockpit.names[1], 'Finn');
});

// A Madscan session, waiting, with eggs on cards 2 and 5.
function madscanSession() {
  const chosen = applyCommand(createSession(), { type: 'select-game', game: 'madscan' });
  const two = applyCommand(chosen, { type: 'madscan-place', card: 2, egg: 'golden' });
  return applyCommand(two, { type: 'madscan-place', card: 5, egg: 'striped' });
}

test('Madscan commands from a page are checked like any other', () => {
  const accepted = [
    parseCommand({ type: 'madscan-place', card: 3, egg: 'starry' }),
    parseCommand({ type: 'madscan-place', card: 3, egg: null }),
    parseCommand({ type: 'madscan-grabbed', outcome: 'nothing', card: 4 }),
  ];
  const refused = [
    parseCommand({ type: 'madscan-place', card: 0, egg: 'starry' }),
    parseCommand({ type: 'madscan-place', card: 3, egg: 'dragon' }),
    parseCommand({ type: 'madscan-found', card: 'two' }),
    parseCommand({ type: 'madscan-signal', signal: { kind: 'offer', sdp: 'not a description' } }),
  ];

  assert.deepEqual(accepted, [
    { type: 'madscan-place', card: 3, egg: 'starry' },
    { type: 'madscan-place', card: 3, egg: null },
    { type: 'madscan-grabbed', outcome: 'nothing', card: null },
  ]);
  assert.deepEqual(refused, [undefined, undefined, undefined, undefined]);
});

test('in a Madscan round a grab counts, the TV\'s answer marks the egg found, and a new round starts afresh', () => {
  const playing = applyCommand(madscanSession(), { type: 'start' });
  const grabbed = applyCommand(playing, { type: 'madscan-grab' });

  const caught = applyCommand(grabbed, { type: 'madscan-grabbed', outcome: 'found', card: 5 });
  const next = applyCommand(applyCommand(caught, { type: 'stop' }), { type: 'start' });

  assert.equal(grabbed.madscan.grabs, 1);
  assert.deepEqual(caught.madscan.grab, { n: 1, outcome: 'found' });
  assert.deepEqual(caught.madscan.found, [5]);
  assert.deepEqual(next.madscan.found, []);
  assert.equal(next.madscan.placements.length, 2);
});

test('outside a round nothing can be grabbed or found', () => {
  const waiting = madscanSession();

  const grabbed = applyCommand(waiting, { type: 'madscan-grab' });
  const found = applyCommand(waiting, { type: 'madscan-found', card: 2 });

  assert.equal(grabbed, waiting);
  assert.equal(found, waiting);
});

test('Madscan\'s eggs are kept with the family, and come back after a restart', () => {
  const restored = restoreSession(JSON.parse(JSON.stringify(familyOf(madscanSession()))));

  assert.deepEqual(restored.madscan.placements, [{ card: 2, egg: 'golden' }, { card: 5, egg: 'striped' }]);
});
