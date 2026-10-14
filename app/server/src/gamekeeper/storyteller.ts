// The storyteller: a dungeon master who runs one campaign across the TV games. The main model writes each
// chapter (which game, its goal, an opening and a finale) and keeps "the story so far" between sessions;
// during a round the fast model makes small moves now and then: a line for the TV, and at most one of the
// game's own levers, checked like any director button. It sees only game events: no names, no voices.
import type { Chapter, Command, Game, MusicChoice, Session, StoryMode, StoryStatus } from '#shared/protocol.ts';
import { FIREFLY_COLOURS, GAMES, GAME_TITLES, SONG_COLOURS, SONG_PARTS } from '#shared/protocol.ts';
import type { Store } from '../store.ts';
import { pickProvider } from './budget.ts';
import type { Provider } from './provider.ts';
import type { ArtDirector } from './art.ts';
import { DEFAULT_WORLD, describeWorld, type World } from '#shared/worlds.ts';
import { DEFAULT_LANGUAGE, type Language } from '#shared/i18n.ts';

export type StorySettings = {
  mode: StoryMode; character: string; setting: string; ages: string;
  title: string; summary: string; chapter: Chapter | null; next: Chapter | null; chapters: number;
  steering: string[];
  lines: { at: string; text: string }[]; moves: { at: string; text: string }[];
};
export const NEW_STORY: StorySettings = {
  mode: 'off', character: 'Kapitein Kompas', setting: 'Een reis langs wonderlijke plekken, met een ruimteschip, een tuin vol vuurvliegjes en zwevende eilanden.',
  ages: '4 tot 9 jaar', title: '', summary: '', chapter: null, next: null, chapters: 0, steering: [], lines: [], moves: [],
};

// How often the fast model is asked for a move during a round: sooner when something happened.
export const BEAT_AFTER_EVENTS_MS = 25_000;
export const BEAT_QUIET_MS = 50_000;
// Lines closer together than this would talk over the game.
const LINE_GAP_MS = 12_000;
const NEXT_CHAPTER_DELAY_MS = 15_000;
const KEEP = 8;
const MAX_LINE = 240;

// The moves the storyteller may make in each game: the same levers the director has, nothing else.
export const MOVES: Record<Game, readonly string[]> = {
  platformer: ['none'],
  firefly: ['none', 'release', 'rain-on', 'rain-off', 'owl-on', 'owl-off', 'any-colour', ...FIREFLY_COLOURS.map(colour => `only-${colour}`)],
  cockpit: ['none', 'break', 'fix', 'swap'],
  'jamback': ['none', ...SONG_COLOURS, ...SONG_PARTS],
  madscan: ['none', 'swap'],
};
export function moveCommand(game: Game, move: string): Command | undefined {
  if (!MOVES[game].includes(move) || move === 'none') return undefined;
  if (game === 'madscan') return { type: 'madscan-swap' };
  if (game === 'cockpit') return { type: move === 'break' ? 'cockpit-break' : move === 'fix' ? 'cockpit-fix' : 'cockpit-swap' };
  if (game === 'jamback') {
    const colour = SONG_COLOURS.find(item => item === move);
    const part = SONG_PARTS.find(item => item === move);
    return colour ? { type: 'jamback-colour', colour } : part ? { type: 'jamback-part', part } : undefined;
  }
  if (move === 'release') return { type: 'firefly-release' };
  if (move === 'rain-on' || move === 'rain-off') return { type: 'firefly-rain', on: move === 'rain-on' };
  if (move === 'owl-on' || move === 'owl-off') return { type: 'firefly-owl', on: move === 'owl-on' };
  if (move === 'any-colour') return { type: 'firefly-only', colour: null };
  const colour = FIREFLY_COLOURS.find(item => `only-${item}` === move);
  return colour ? { type: 'firefly-only', colour } : undefined;
}

const GAME_RULES = `The games on the TV:
- platformer: the players run and jump across platforms, collect diamonds and reach the flag. No levers.
- firefly (Firefly Jar): the players swing motion controllers like nets to catch fireflies into a shared jar (20 fill it).
  Levers: release more fireflies; rain on/off (harder, slower); owl awake/asleep (while awake, any swing frees a firefly, so everyone freezes); a colour challenge (only one colour counts) or any colour.
- cockpit: a spacecraft. One player flies through glowing rings (12 to dock at the space station) while the other repairs the engine in the back; the longer a fault is left open the harder the craft shakes and the less the stick can do, and hitting an asteroid ends the flight.
  Levers: break an engine part, fix everything, ask the players to swap seats (they swap in the room; nothing changes on the devices).
- madscan: an egg hunt. One player (the searcher) walks the house with a phone's camera; only the sitter at the TV sees the virtual eggs on printed cards and shouts directions. A round ends when every egg is found or the time runs out.
  Levers: ask the players to swap places (the other phone becomes the searcher's).`;

// The language the storyteller speaks, named for the model, and how it addresses players without names.
export const SPOKEN: Record<Language, { name: string; everyone: string }> = {
  nl: { name: 'Dutch', everyone: '"piloten", "vangers", "spelers" or "jullie"' },
  en: { name: 'English', everyone: '"pilots", "catchers", "players" or "you all"' },
};

// Fixed for a campaign (it changes only when the parent edits the character, setting or ages), so it caches.
export function storySystem(story: Pick<StorySettings, 'character' | 'setting' | 'ages'>, world: World = DEFAULT_WORLD, language: Language = DEFAULT_LANGUAGE): string {
  const spoken = SPOKEN[language];
  return `You are ${story.character}, the storyteller and game master of the Machine Room: a family game room where \
children play games on the TV together, with a parent nearby. You run one long campaign that ties the games into a story, \
chapter by chapter. Every game takes place in the family's world, so the whole story does too.
${describeWorld(world)}
Use the world's names for things (in ${spoken.name} when you speak), and its places in the home where they fit.
The parent's notes on the campaign: ${story.setting} The children are ${story.ages}.

${GAME_RULES}

How you speak and act:
- Everything you say is read aloud on the TV in ${spoken.name}: short, warm, playful sentences (at most 25 words), easy for young children.
- Celebrate effort and teamwork; never scold, never frighten, no violence. Tension is fine when it is gentle and soon resolved.
- Never use, guess or ask for anyone's name; say ${spoken.everyone}. Never ask for personal details.
- Invent your own characters, places and plots; never use characters, places or stories from existing books, films, games or brands.
- Act only through the moves you are offered. Pull a lever when it makes the story better, not all the time; often the best move is none.
- The parent may steer you with short notes. Follow them.`;
}

const chapterSchema = (spoken: string) => ({
  type: 'object', additionalProperties: false,
  required: ['title', 'summary', 'next'],
  properties: {
    title: { type: 'string', description: `The campaign's title, in ${spoken} (keep the existing one unless there is none).` },
    summary: { type: 'string', description: 'The story so far, in English, at most 150 words, including the chapter just finished.' },
    next: {
      type: 'object', additionalProperties: false,
      required: ['game', 'title', 'goal', 'teaser', 'opening', 'finale', 'beats', 'artBrief'],
      properties: {
        game: { type: 'string', enum: [...GAMES] },
        title: { type: 'string', description: `Chapter title, in ${spoken}.` },
        goal: { type: 'string', description: `What the players must do, in story terms, in ${spoken}, one sentence.` },
        teaser: { type: 'string', description: `Said on the TV before the chapter starts: what is coming, in ${spoken}.` },
        opening: { type: 'string', description: `Said when the round starts, in ${spoken}.` },
        finale: { type: 'string', description: `Said when the players win the round, in ${spoken}.` },
        beats: { type: 'array', items: { type: 'string' }, description: 'Two to five story moments you plan for the round, in English, for yourself.' },
        artBrief: { type: 'string', description: 'For the art director, in English, one or two sentences: the mood, time of day, weather and the feel of the music.' },
      },
    },
  },
});

function beatSchema(moves: readonly string[], spoken: string) {
  return {
    type: 'object', additionalProperties: false, required: ['say', 'move', 'why'],
    properties: {
      say: { type: 'string', description: `A line for the TV in ${spoken}, or "" to stay quiet.` },
      move: { type: 'string', enum: [...moves] },
      why: { type: 'string', description: 'For the parent, in English, a few words: why this move or line.' },
    },
  };
}

export type Storyteller = {
  status: () => StoryStatus;
  // Whether the running chapter has its own music, so the game's usual playlist should stay quiet.
  ownsMusic: () => boolean;
  sessionChanged: (before: Session, after: Session) => void;
  event: (game: Game, event: string, detail: string) => void;
  setMode: (mode: StoryMode) => void;
  steer: (text: string) => void;
  setup: (character: string, setting: string, ages: string) => void;
  restart: () => void;
  planNext: () => void;
  // A plan the parent chose (often from the game designer): the next chapter starts from its premise.
  adoptPlan: (plan: { game: Game; title: string; premise: string; artBrief: string }) => void;
  tick: () => void;
  stop: () => void;
};

export function createStoryteller({ store, providers, session, apply, speak, note, changed, art, playMusic = () => {}, now = Date.now }: {
  store: Store; providers: { claude: Provider; openai: Provider };
  // The art director, who turns each chapter's brief into a look and music.
  art?: ArtDirector;
  playMusic?: (choice: MusicChoice, volume: number | null) => void;
  session: () => Session;
  apply: (command: Command) => void;
  // Plays a line on the TV in the narrator's voice.
  speak: (text: string) => void;
  note: (message: string) => void;
  changed: () => void;
  now?: () => number;
}): Storyteller {
  const read = (): StorySettings => ({ ...NEW_STORY, ...store.get('story') });
  const write = (next: StorySettings) => { store.set('story', next); changed(); };
  const update = (change: (story: StorySettings) => Partial<StorySettings>) => write({ ...read(), ...change(read()) });
  const stamp = () => new Date(now()).toISOString();
  const remember = (list: { at: string; text: string }[], text: string) => [{ at: stamp(), text }, ...list].slice(0, KEEP);

  let thinking = false;
  let events: string[] = [];
  let roundStartedAt = 0;
  let lastBeat = 0;
  let lastLine = 0;
  let playingRound: number | undefined;
  let pendingNext: ReturnType<typeof setTimeout> | undefined;

  function say(text: string, force = false) {
    const line = text.trim().slice(0, MAX_LINE);
    if (!line || (!force && now() - lastLine < LINE_GAP_MS)) return;
    lastLine = now();
    speak(line);
    update(story => ({ lines: remember(story.lines, line) }));
  }

  // Asks a model for JSON, within the shared budget. Returns undefined when no model may answer.
  async function ask(layer: 1 | 2, prompt: string, schema: Record<string, unknown>, name: string): Promise<unknown> {
    const pick = pickProvider(store, providers);
    if ('refusal' in pick) {
      if (read().mode === 'on') {
        update(() => ({ mode: 'paused' }));
        note(pick.refusal === 'budget' ? "Storyteller paused: today's AI budget is spent" : 'Storyteller paused: no AI key on the setup page');
      }
      return undefined;
    }
    const result = await pick.provider.json({ layer, system: storySystem(read(), session().world, session().language), prompt, schema, name, purpose: 'story' });
    for (const call of result.usage) store.recordUsage(call);
    return result.value;
  }

  const steeringText = (story: StorySettings) => (story.steering.length ? `\nThe parent's notes (follow them):\n- ${story.steering.join('\n- ')}` : '');

  // The main model closes the chapter (if any) and writes the next one.
  async function writeChapter(forGame?: Game, from?: { premise: string; artBrief: string; title: string }) {
    if (thinking) return;
    thinking = true;
    changed();
    try {
      const story = read();
      const prompt = `Campaign: ${story.title || '(no title yet: invent one)'}
The story so far: ${story.summary || '(the campaign is just starting)'}
${story.chapter ? `The chapter just finished: ${story.chapter.number}. "${story.chapter.title}" in ${story.chapter.game}: ${story.chapter.goal}` : 'There is no chapter yet.'}
${forGame ? `The next chapter must use the game: ${forGame}.` : 'Choose the game for the next chapter; vary the games over the campaign.'}${
  from?.premise ? `\nThe parent chose tonight's plan "${from.title}". Start the chapter from its premise: ${from.premise}` : ''}${steeringText(story)}
Write the updated summary and the next chapter.`;
      const value = await ask(2, prompt, chapterSchema(SPOKEN[session().language].name), 'chapter') as { title: string; summary: string; next: Omit<Chapter, 'number' | 'art'> } | undefined;
      if (!value?.next || !GAMES.includes(value.next.game)) return;
      const chapter: Chapter = {
        number: story.chapters + 1, game: forGame ?? value.next.game, title: value.next.title.slice(0, 80), goal: value.next.goal.slice(0, 200),
        teaser: value.next.teaser.slice(0, MAX_LINE), opening: value.next.opening.slice(0, MAX_LINE), finale: value.next.finale.slice(0, MAX_LINE),
        beats: value.next.beats.slice(0, 5).map(beat => beat.slice(0, 200)),
        // The plan's own art brief wins: it was written for tonight.
        artBrief: (from?.artBrief || String(value.next.artBrief ?? '')).slice(0, 400), art: null,
      };
      // The art director dresses the chapter before it reaches the TV.
      if (art) chapter.art = (await art.direct({ game: chapter.game, brief: chapter.artBrief, title: chapter.title })) ?? null;
      update(() => ({ title: (value.title || story.title).slice(0, 80), summary: value.summary.slice(0, 1500), next: chapter, chapters: chapter.number, steering: [] }));
      note(`Storyteller wrote chapter ${chapter.number}: "${chapter.title}" (${GAME_TITLES[chapter.game]})`);
    } catch (error) {
      note(`Storyteller could not write a chapter: ${error instanceof Error ? error.message : error}`);
    } finally {
      thinking = false;
      changed();
    }
  }

  // The chapter's look goes on the TV and its music starts (on the WiiM, when Spotify is linked).
  function dress(chapter: Chapter | null) {
    if (!chapter?.art) return;
    apply({ type: 'art-look', look: chapter.art.look });
    if (chapter.art.music.action !== 'keep') playMusic(chapter.art.music, chapter.art.volume);
  }

  // Puts the written chapter on the TV: its game waits at the start screen while the teaser plays.
  // `wonRound` is the round just won; if a new round has started since, the chapter waits for later.
  function stageNext(wonRound?: number) {
    const story = read();
    const current = session();
    if (story.mode !== 'on' || !story.next || (current.phase === 'playing' && current.round !== wonRound)) return;
    update(current => ({ chapter: current.next, next: null }));
    if (session().game !== story.next.game) apply({ type: 'select-game', game: story.next.game });
    dress(story.next);
    say(story.next.teaser, true);
  }

  // The fast model looks at what happened and may say something and pull one lever.
  async function beat() {
    const story = read();
    const chapter = story.chapter;
    const current = session();
    if (thinking || !chapter || chapter.game !== current.game) return;
    thinking = true;
    lastBeat = now();
    const happened = events.splice(0);
    changed();
    try {
      const levers = current.game === 'firefly' ? `Levers now: rain ${current.firefly.rain ? 'on' : 'off'}, owl ${current.firefly.owl ? 'awake' : 'asleep'}, colour challenge ${current.firefly.only ?? 'none'}.`
        : current.game === 'cockpit' ? `The ${current.cockpit.pilot} seat is flying.`
        : current.game === 'jamback' ? `The song is ${current.jamback.colour}, in its ${current.jamback.part}.`
        : current.game === 'madscan' ? `The ${current.madscan.searcher} seat is searching; ${current.madscan.found.length} of ${current.madscan.placements.length} eggs found.` : '';
      const prompt = `Chapter ${chapter.number}: "${chapter.title}" in ${chapter.game}. Goal: ${chapter.goal}
Your plan for this round: ${chapter.beats.join(' / ')}
The round has run for ${Math.round((now() - roundStartedAt) / 1000)} seconds. ${levers}
Since your last move: ${happened.length ? happened.join(', ') : 'nothing much happened'}.
Your last lines: ${story.lines.slice(0, 3).map(line => `"${line.text}"`).join(' ') || 'none yet'}${steeringText(story)}
Choose a short line (or "") and at most one move.`;
      // The plan in play may allow fewer levers than the game has.
      const plan = current.plan?.game === chapter.game ? current.plan : null;
      const moves = MOVES[chapter.game].filter(move => move === 'none' || !plan || plan.levers.includes(move));
      const value = await ask(1, prompt, beatSchema(moves, SPOKEN[session().language].name), `beat-${chapter.game}-${moves.length}`) as { say: string; move: string; why: string } | undefined;
      if (!value || session().phase !== 'playing') return;
      const command = moves.includes(value.move) ? moveCommand(chapter.game, value.move) : undefined;
      if (command) apply(command);
      if (command || value.say) update(latest => ({ moves: remember(latest.moves, `${value.move === 'none' ? 'Spoke' : value.move}: ${value.why}`.slice(0, 160)) }));
      say(value.say);
    } catch (error) {
      note(`Storyteller move failed: ${error instanceof Error ? error.message : error}`);
    } finally {
      thinking = false;
      changed();
    }
  }

  return {
    ownsMusic: () => read().mode === 'on' && read().chapter?.art?.music.action === 'play',
    status: () => {
      const story = read();
      return {
        mode: story.mode, character: story.character, setting: story.setting, ages: story.ages, title: story.title, summary: story.summary,
        chapter: story.chapter, thinking, lines: story.lines, moves: story.moves, steering: story.steering,
      };
    },
    sessionChanged(before, after) {
      if (read().mode !== 'on') return;
      // A round starts: the chapter for this game opens (written first if there is none yet).
      if (after.phase === 'playing' && after.round !== playingRound) {
        playingRound = after.round;
        roundStartedAt = now();
        lastBeat = now();
        events = [];
        clearTimeout(pendingNext);
        const story = read();
        if (story.next?.game === after.game) { update(current => ({ chapter: current.next, next: null })); dress(story.next); }
        const chapter = read().chapter;
        if (chapter?.game === after.game) say(chapter.opening, true);
        else void writeChapter(after.game).then(() => { stageNextForRound(); });
      }
      if (before.phase === 'playing' && after.phase === 'waiting') playingRound = undefined;
    },
    event(game, event, detail) {
      if (read().mode !== 'on' || session().phase !== 'playing' || game !== session().game) return;
      if (event === 'won') {
        const chapter = read().chapter;
        if (chapter?.game === game) say(chapter.finale, true);
        note(`Storyteller: chapter ${chapter?.number ?? '?'} won`);
        // Write the next chapter while the players celebrate, then put it on the TV.
        const wonRound = session().round;
        void writeChapter().then(() => { pendingNext = setTimeout(() => stageNext(wonRound), NEXT_CHAPTER_DELAY_MS); });
        return;
      }
      events.push(detail ? `${event} (${detail})` : event);
      if (events.length > 40) events.splice(0, events.length - 40);
    },
    setMode(mode) {
      update(() => ({ mode }));
      note(`Storyteller ${mode === 'on' ? 'running' : mode}`);
      if (mode === 'on' && !read().chapter && !read().next) void writeChapter(session().game).then(() => stageNext());
    },
    steer(text) {
      update(story => ({ steering: [...story.steering, text.slice(0, 200)].slice(-5) }));
      note('Storyteller: the parent steered the story');
    },
    setup(character, setting, ages) { update(() => ({ character, setting, ages })); },
    restart() {
      update(story => ({ ...NEW_STORY, mode: story.mode, character: story.character, setting: story.setting, ages: story.ages }));
      note('Storyteller: a new campaign begins');
    },
    planNext() { void writeChapter().then(() => stageNext()); },
    adoptPlan(plan) {
      if (read().mode !== 'on') return;
      // Whatever was planned before gives way to the chosen plan.
      update(() => ({ next: null }));
      void writeChapter(plan.game, plan).then(() => stageNext());
    },
    // Called every few seconds: a move is due after some events, or after a quiet spell.
    tick() {
      if (read().mode !== 'on' || session().phase !== 'playing' || thinking) return;
      const since = now() - lastBeat;
      if ((events.length && since >= BEAT_AFTER_EVENTS_MS) || since >= BEAT_QUIET_MS) void beat();
    },
    stop() { clearTimeout(pendingNext); },
  };

  // A round started before its chapter existed: open it as soon as it is written.
  function stageNextForRound() {
    const story = read();
    if (story.next?.game === session().game) {
      update(current => ({ chapter: current.next, next: null }));
      dress(story.next);
      say(story.next.opening, true);
    }
  }
}
