import test from 'node:test';
import assert from 'node:assert/strict';
import { createStoryteller, moveCommand, storySystem, NEW_STORY, BEAT_AFTER_EVENTS_MS } from '../src/gamekeeper/storyteller.ts';
import { applyCommand, createSession } from '../src/session.ts';
import { openStore, type Store } from '../src/store.ts';
import type { JsonRequest, Provider } from '../src/gamekeeper/provider.ts';
import type { ArtDirection, Command, Session } from '../../shared/protocol.ts';
import type { ArtDirector } from '../src/gamekeeper/art.ts';
import { createArtDirector } from '../src/gamekeeper/art.ts';

const CHAPTER = {
  title: 'De Sterrenreis', summary: 'The crew set off.',
  next: { game: 'cockpit', title: 'Naar de Maan', goal: 'Vlieg door twaalf ringen.', teaser: 'Daar komt het ruimteschip!', opening: 'Motoren aan!', finale: 'Aangemeerd, geweldig!', beats: ['a fault halfway'], artBrief: 'Night flight, starry, calm music.' },
};

// A pretend model that answers each JSON request in turn and records what it was asked.
function scripted(answers: unknown[]): Provider & { asked: JsonRequest[] } {
  const asked: JsonRequest[] = [];
  return {
    asked, state: () => 'ready', turn: async () => { throw new Error('not used'); },
    json: async request => {
      asked.push(request);
      return { value: answers[asked.length - 1], usage: [{ provider: 'claude', model: 'claude-opus-5-5', layer: request.layer, purpose: 'story', inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: 0.001 }] };
    },
  };
}
const none: Provider = { state: () => 'not-set-up', turn: async () => { throw new Error('none'); }, json: async () => { throw new Error('none'); } };
const settle = () => new Promise(resolve => setImmediate(resolve));

function setup(store: Store, claude: Provider, game: Session['game'] = 'cockpit', art?: ArtDirector) {
  let session: Session = { ...createSession(), game };
  let clock = 1_000_000;
  const spoken: string[] = [];
  const applied: Command[] = [];
  const notes: string[] = [];
  const music: [string, number | null][] = [];
  const teller = createStoryteller({
    art, playMusic: (uri, volume) => music.push([uri, volume]),
    store, providers: { claude, openai: none }, session: () => session,
    apply: command => { applied.push(command); const before = session; session = applyCommand(session, command); teller.sessionChanged(before, session); },
    speak: text => spoken.push(text), note: message => notes.push(message), changed: () => {}, now: () => clock,
  });
  const start = () => { const before = session; session = applyCommand(session, { type: 'start' }); teller.sessionChanged(before, session); };
  return { teller, spoken, applied, notes, music, start, advance: (ms: number) => { clock += ms; }, session: () => session };
}

test('switching the storyteller on writes the first chapter and plays its teaser', async () => {
  const store = openStore(':memory:');
  const claude = scripted([CHAPTER]);
  const { teller, spoken } = setup(store, claude);

  teller.setMode('on');
  await settle();

  assert.equal(claude.asked[0].layer, 2);
  assert.equal(claude.asked[0].purpose, 'story');
  assert.equal(teller.status().chapter?.title, 'Naar de Maan');
  assert.equal(teller.status().title, 'De Sterrenreis');
  assert.deepEqual(spoken, ['Daar komt het ruimteschip!']);
  assert.equal(store.usageByPurpose(new Date(0))[0].purpose, 'story');
});

test('a round opens the chapter, and after some events the fast model makes a checked move', async () => {
  const store = openStore(':memory:');
  const claude = scripted([CHAPTER, { say: 'Oei, er rammelt iets!', move: 'break', why: 'some tension' }]);
  const { teller, spoken, applied, start, advance } = setup(store, claude);
  teller.setMode('on');
  await settle();

  start();
  teller.event('cockpit', 'ring', '1 of 12');
  advance(BEAT_AFTER_EVENTS_MS);
  teller.tick();
  await settle();

  assert.deepEqual(spoken, ['Daar komt het ruimteschip!', 'Motoren aan!', 'Oei, er rammelt iets!']);
  assert.deepEqual(applied.at(-1), { type: 'cockpit-break' });
  assert.equal(claude.asked[1].layer, 1);
  assert.match(claude.asked[1].prompt, /ring \(1 of 12\)/);
  assert.equal(teller.status().moves[0].text, 'break: some tension');
});

test('moves outside the game\'s own levers are refused', () => {
  assert.equal(moveCommand('cockpit', 'reboot'), undefined);
  assert.equal(moveCommand('platformer', 'break'), undefined);
  assert.deepEqual(moveCommand('firefly', 'only-blue'), { type: 'firefly-only', colour: 'blue' });
});

test('winning plays the finale, writes the next chapter and puts its game on the TV', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const store = openStore(':memory:');
  const next = { ...CHAPTER, summary: 'They reached the moon.', next: { ...CHAPTER.next, game: 'firefly', title: 'Lichtjes', teaser: 'Naar de tuin!' } };
  const claude = scripted([CHAPTER, next]);
  const { teller, spoken, applied, start, session } = setup(store, claude);
  teller.setMode('on');
  await settle();
  start();

  teller.event('cockpit', 'won', 'docked');
  await settle();
  t.mock.timers.tick(15_000);

  assert.deepEqual(spoken.slice(-2), ['Aangemeerd, geweldig!', 'Naar de tuin!']);
  assert.match(claude.asked[1].prompt, /The chapter just finished: 1\. "Naar de Maan"/);
  assert.deepEqual(applied.at(-1), { type: 'select-game', game: 'firefly' });
  assert.equal(session().game, 'firefly');
  assert.equal(teller.status().summary, 'They reached the moon.');
});

test('the parent\'s steering reaches the next prompt', async () => {
  const store = openStore(':memory:');
  const claude = scripted([CHAPTER]);
  const { teller } = setup(store, claude);

  teller.steer('Make it calm, they are tired');
  teller.setMode('on');
  await settle();

  assert.match(claude.asked[0].prompt, /Make it calm, they are tired/);
});

test('without a key the storyteller pauses and says why', async () => {
  const store = openStore(':memory:');
  const { teller, notes } = setup(store, none);

  teller.setMode('on');
  await settle();

  assert.equal(teller.status().mode, 'paused');
  assert.ok(notes.includes('Storyteller paused: no AI key on the setup page'));
});

test('the storyteller is told to speak Dutch, avoid names and invent its own stories', () => {
  const system = storySystem(NEW_STORY);

  assert.match(system, /Dutch/);
  assert.match(system, /Never use, guess or ask for anyone's name/);
  assert.match(system, /never use characters, places or stories from existing books/);
});

test('each chapter is dressed by the art director: a look on the TV and the family\'s playlist', async () => {
  const store = openStore(':memory:');
  const direction: ArtDirection = {
    look: { timeOfDay: 'night', weather: 'stars', light: 'cool', title: 'Naar de Maan' },
    playlist: { name: 'Ruimte', uri: 'spotify:playlist:37i9dQZF1DX0XUsuxWHRQd' }, volume: 35, why: 'calm night flight',
  };
  const briefs: string[] = [];
  const art: ArtDirector = { direct: async brief => { briefs.push(brief.brief); return direction; } };
  const { teller, applied, music } = setup(store, scripted([CHAPTER]), 'cockpit', art);

  teller.setMode('on');
  await settle();

  assert.deepEqual(briefs, ['Night flight, starry, calm music.']);
  assert.deepEqual(applied.at(-1), { type: 'art-look', look: direction.look });
  assert.deepEqual(music, [['spotify:playlist:37i9dQZF1DX0XUsuxWHRQd', 35]]);
  assert.equal(teller.ownsMusic(), true);
});

test('the art director only chooses from the allowed looks and the family\'s own playlists', async () => {
  const store = openStore(':memory:');
  const model = scripted([{ timeOfDay: 'dusk', weather: 'drizzle', light: 'warm', title: 'Lichtjes in de tuin', playlist: 'Somebody else\'s', volume: 99, why: 'cosy' }]);
  const art = createArtDirector({ store, providers: { claude: model, openai: none }, playlists: () => [{ name: 'Tuin', uri: 'spotify:playlist:37i9dQZF1DX0XUsuxWHRQd' }], note: () => {} });

  const decision = await art.direct({ game: 'firefly', brief: 'A warm evening in the garden' });

  assert.deepEqual(decision?.look, { timeOfDay: 'dusk', weather: 'clear', light: 'warm', title: 'Lichtjes in de tuin' });
  assert.equal(decision?.playlist, null);
  assert.equal(model.asked[0].layer, 1);
  assert.deepEqual((model.asked[0].schema as { properties: { weather: { enum: string[] } } }).properties.weather.enum, ['clear', 'mist', 'snow', 'stars']);
});

test('a plan limits the levers the storyteller may pull', async () => {
  const store = openStore(':memory:');
  const claude = scripted([CHAPTER, { say: '', move: 'break', why: 'tension' }]);
  const { teller, applied, start, advance, session } = setup(store, claude);
  teller.setMode('on');
  await settle();
  applied.push({ type: 'plan-set', plan: { id: 'cockpit-short', title: 'Short', game: 'cockpit', parameters: {}, levers: ['fix', 'swap'], checklist: [] } });
  Object.assign(session(), { plan: { id: 'cockpit-short', title: 'Short', game: 'cockpit', parameters: {}, levers: ['fix', 'swap'], checklist: [] } });
  start();

  teller.event('cockpit', 'ring', '');
  advance(BEAT_AFTER_EVENTS_MS);
  teller.tick();
  await settle();

  const schema = claude.asked[1].schema as { properties: { move: { enum: string[] } } };
  assert.deepEqual(schema.properties.move.enum, ['none', 'fix', 'swap']);
  assert.equal(applied.some(command => command.type === 'cockpit-break'), false);
});

test('a plan the parent chose becomes the next chapter, with its own art brief', async () => {
  const store = openStore(':memory:');
  const briefs: string[] = [];
  const art: ArtDirector = { direct: async brief => { briefs.push(brief.brief); return null as never; } };
  const claude = scripted([CHAPTER, CHAPTER]);
  const { teller } = setup(store, claude, 'cockpit', art);
  teller.setMode('on');
  await settle();

  teller.adoptPlan({ game: 'cockpit', title: 'Rescue on the Moon', premise: 'A tiny moon called for help.', artBrief: 'Night, stars, soft music.' });
  await settle();

  assert.match(claude.asked[1].prompt, /Start the chapter from its premise: A tiny moon called for help\./);
  assert.match(claude.asked[1].prompt, /The next chapter must use the game: cockpit/);
  assert.equal(briefs.at(-1), 'Night, stars, soft music.');
});
