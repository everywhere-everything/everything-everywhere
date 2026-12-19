# Gamekeeper

Status: **first version, decided for the prototype** (decisions 56 to 63). Four AI roles share one set of keys and one budget:

- **The gamekeeper chat**: the parent's partner beside the director. It can look at and run the games, and look after the Pi.
- **The storyteller**: a game master who runs one campaign across the games, during play, on its own while the parent steers (see below).
- **The art director**: dresses each scene, directed by the storyteller or by the parent through the chat (see below).
- **The game designer**: before play, composes tonight's plan from what the family has (see below).

## Keys

On the setup page, under **Gamekeeper**, paste an API key for **Claude** (<https://console.anthropic.com>) and/or **OpenAI** (<https://platform.openai.com/api-keys>), and choose which is asked first. Both are paid per use; if the first is missing or failing, the other answers. (A first version used Sign in with ChatGPT; the user switched to API keys, decision 57. Anthropic does not allow third-party apps to use a Claude subscription at all.)

Keys are kept in the Pi's database and never shown again, only their last four characters. Agents must not ask for or handle them.

## Layers

Each question goes as far down this list as it needs:

| Layer | Who answers | Can do | Cost |
| --- | --- | --- | --- |
| 0 | No model: plain commands such as "start", "stop", "kies cockpit", "muziek uit", "status" (Dutch or English) | Start, stop, choose a game, music, a status summary | Free, instant, offline |
| 1 | Fast model: Claude Haiku 5.5 at low effort, or OpenAI GPT-6 Luna | Look (status, activity log) and run the games (levers, asking the players to swap seats, music); hands harder questions on with `escalate` | Haiku 5.5 or GPT-6 Luna: $0.10 in / $0.50 out per million tokens |
| 2 | Main model: Claude Opus 5.5 at medium effort (with Anthropic's server-side fallback on a refusal), or OpenAI GPT-6.1 Sol | Everything in layer 1, plus the Pi through the helper | Opus 5.5: $4 / $20; GPT-6.1 Sol: $2 / $10 per million tokens |

To keep calls small and cheap:

- The system prompts and tool definitions never change, and are cached (Claude cache markers; OpenAI's automatic caching with a fixed cache key per layer), so repeat turns read them at a tenth of the price or less. OpenAI responses are not stored at OpenAI (`store: false`).
- The model sees the last 16 chat lines as plain text. Tool calls and their results stay inside the turn that made them.
- Tool results are short, plain summaries.

## Usage and cost

- **Every answer** in the chat says which layer and model handled it, how many tokens it took (and how many came from the cache), and what it cost in euros, or "free".
- **The chat header** shows today's spending against the daily cap, with a small bar that turns red past 80%.
- **The setup page** shows a usage table for today, the last 7 days and the last 30 days: answers, how many each layer handled, tokens in and out, the share read from the cache, and cost in euros and dollars. Below it is the last 30 days by model.
- **The daily cap** (default €2, set on the setup page with the dollar-to-euro rate) covers both providers and the storyteller. Once today's spending reaches it, the gamekeeper answers only layer-0 commands until midnight, and logs it in the activity log. A layer-1 answer that wants layer 2 is checked against the cap again first.
- Every call is a row in the database's `ai_usage` table (time, provider, model, layer, tokens, cost).

## Looking after the Pi

The main model may use the **Pi helper** (`app/host/machine-room-helper.py`). This is a Python service running as the desktop user outside the container, on a Unix socket mounted into the container. It only knows fixed actions and takes no arguments, so nothing the model writes reaches a shell:

| Action | What it runs | Asks first |
| --- | --- | --- |
| health | `vcgencmd` temperature and throttling, `uptime`, `df`, `free` | No |
| wifi | `iw dev wlan0 link`, passing on only the frequency (never the network name or the router's address) | No |
| tv-logs | The TV service's last 40 journal lines | No |
| services | The TV service's status and the container | No |
| restart-tv | `systemctl --user restart machine-room-tv.service` | Yes |
| restart-server | `docker restart machine-room` | Yes |
| reboot | `systemctl reboot` | Yes |
| shutdown | `systemctl poweroff` | Yes |

For "Asks first", the chat shows Yes and No buttons. No answer within two minutes counts as no. What was done is written to the activity log. `--setup` installs and enables the helper (`machine-room-helper.service`, with lingering so it runs without a login), and deploy mounts its socket.

## Is the gamekeeper on?

The director shows it above the panels, next to the big Start and Stop buttons: **Gamekeeper is ON** (a model is set up and the storyteller is running), **OFF** (a model is set up but the storyteller is paused or off, with a button to turn it on) or **has no AI key**. Only when it is ON is anything spoken in the games or moved by itself; the narrator voice has to be on too (Setup). The storyteller starts **off** on a new Pi, so a family that has added a key but never pressed Run hears nothing in the games.

## The storyteller

A dungeon master for the whole room. It runs **one campaign across the games**, chapter by chapter, and remembers the story so far between sessions (kept in the Pi's database). The parent sets its character, setting and the children's ages on the setup page (default: Kapitein Kompas, for 4 to 9 year olds). On the director, the parent can:

- **Run**, **Pause** or switch it **Off**.
- **Steer** it with a short note ("make it calmer", "a surprise for the pilot"). Notes apply to the next moves and chapter, then clear when a chapter is written.
- Ask it to **write the next chapter now**.
- See what it **said** and what it **did and why**.

How it runs, in layers:

| When | Who | What |
| --- | --- | --- |
| Between chapters | Main model (Opus 5.5 or GPT-6.1 Sol), one JSON answer | Closes the chapter, updates the story so far, and writes the next one: the game, title, goal, a teaser, an opening, a finale and two to five planned moments |
| During a round | Fast model (Haiku 5.5 or GPT-6 Luna), one small JSON answer | At most every 25 seconds after something happened, or every 50 seconds when quiet. It chooses a line for the TV (or silence) and at most one of the game's own levers |
| Everything else | No model | Opening and finale lines, staging the next game, collecting game events, the lever checks |

- **Starting a chapter:** when the chapter is written, its game appears on the TV, waiting at the start screen while the teaser plays. When a round starts, the opening is spoken.
- **Ending a chapter:** when the players win, the finale is spoken and the next chapter is written while they celebrate. Fifteen seconds later its game comes up.

The storyteller only knows the game events the TV reports:
- Cockpit: faults, fixes, crashes into asteroids, rings, docking.
- Firefly Jar: catches, wrong colours, hoots, a full jar.
- Platformer: diamonds, falls, the flag.

It never receives names, voices or anything a child said. Its moves are the director's own levers, checked the same way: Firefly Jar's release, rain, owl and colour challenge, and Cockpit's break, fix and asking the players to swap seats. The Platformer has none.

Its lines (at most 240 characters) play through the TV narrator. They use ElevenLabs when that voice is chosen and the line contains no player's name; otherwise Piper speaks them on the Pi. Its calls count in the usage table as "storyteller", against the same daily cap. When the cap is reached or no key is set, it pauses itself and says so in the activity log.

It is told to:
- speak short, warm sentences for young children, in the room's language (Dutch or English);
- celebrate effort, never scold or frighten;
- never use or ask for names;
- invent its own characters and places, never borrowing from existing books, films, games or brands ([ethics](ethics.md));
- pull levers only when it makes the story better.

Code: `app/server/src/gamekeeper/storyteller.ts`; the TV games report events with `director.event(...)` and play lines from the `narrate` message. Tests use a pretend model (`app/server/tests/storyteller.test.ts`). Nothing has run against a real model yet.

## The game designer

Asked from the director's **Game designer** panel ("30 minutes, three kids, something calm") or in the chat, the main model (Opus 5.5 or GPT-6.1 Sol) composes one [game plan](proposals/mix-and-match.md) for tonight. It reads:
- the inventory: devices connected now, the ones the parent ticked that cannot be detected (keyboard, mouse, webcam), and notes;
- the family's named places;
- the children's ages, and how many players are named (never the names);
- how the cockpit would cast with what is here;
- every game's settings and levers;
- the story so far.

It picks a game and settings the kit can play, uses your places in the setup checklist ("the repairer goes behind the sofa"), and writes a story premise and an art brief. The plan is checked against its game like any other, appears as "from the game designer" with its reasoning, and changes nothing until you press **Use this plan**, or tell the chat to use it.

Using it is the handoff:
- **With the storyteller running:** its next chapter starts from the plan's premise, and the art director dresses it from the plan's art brief.
- **Without the storyteller:** the art director dresses the plan directly.

The designer composes from the existing games only and never writes code. Its calls show as "game designer" in the usage table.

## The world builder

Every game takes place in the family's active world ([proposal](proposals/world.md)). The world builder (`app/server/src/gamekeeper/builder.ts`) uses the main model: the family describes what the children imagine, on the Worlds page or in the chat ("make us a world where…"), and it answers with a whole world as data: name, kind, what is true there, four colours, letters, corners, a motif, what each game's things are called, and a name in that world for each of the home's places. It is told the children's ages and the places, never names. Its answer goes through the same check as any world (unreadable colour pairs fall back, only real places are kept) and lands on the shelf; the parent goes there, or tells the gamekeeper to. It can also change the active world from a brief. Its cost counts as "game designer" in the usage table.

The storyteller, designer and art director are told the active world (`describeWorld` in `app/shared/worlds.ts`), so chapters, plans, looks and songs fit it.

## The art director

The art director is responsible for how the games look and sound. It takes a short brief and decides:

- **The look**, drawn over the game's own picture-book scene (`app/shared/look.ts`), never replacing it, so the children's drawings and the style stay:
  - time of day: usual, day, dusk, night or dawn;
  - weather: clear, mist, snow, stars or drizzle (Firefly Jar has no drizzle, because its rain is a game lever);
  - light: neutral, warm or cool;
  - a chapter title card in the room's language, shown for six seconds when the round starts.
- **The music**: carry on, stop, or one to five specific songs that fit the world and mood, and a gentle volume. The Pi finds them on Spotify, never plays explicit or banned songs, and prefers the family's kept songs for the world ([music](music.md)).

Who directs it:
- **The storyteller**: every chapter it writes includes an art brief ("a calm night flight, starry, soft music"). The art director answers before the chapter reaches the TV, and its look and music arrive with the teaser. While that chapter runs, the game's usual playlist from the setup page stays quiet.
- **The parent**: through the gamekeeper chat ("make it snowy and cosy"), using the `art` tool.

It uses the fast model (Haiku 5.5 or GPT-6 Luna), one small JSON answer per brief, counted as "storyteller" in the usage table. Its answer is checked again on the Pi against the allowed looks and the family's playlist names. The director shows the current look and music with the art director's reason, and a **Usual look** button.

## Privacy

- The parent's chat goes to the chosen provider.
- Tool results describe players by number ("players with a name: 2 of 4"), never by name. The gamekeeper is told not to ask for children's names or personal details.
- Children's speech, drawings and photos are never given to the gamekeeper.
- The chat is kept in the Pi's database until **Clear**.

## Code

- `app/server/src/gamekeeper/`: `gamekeeper.ts` (layers, budget, confirmation, history), `local.ts` (layer 0), `tools.ts`, `claude.ts` (`@anthropic-ai/sdk`), `openai.ts` (`openai`, Responses API), `pricing.ts`.
- Pi helper: `app/server/src/helper.ts` (client) and `app/host/machine-room-helper.py`.
- Director: `app/pages/director/src/ChatPanel.vue` and `GamekeeperSetupPanel.vue`.
- Tests use pretend providers; no real model has been called yet.

Untested:
- Any real model call.
- The helper on the Pi.

## Decisions

Choices the user made are marked *user*.

- **Providers** (*user*). Both Claude and OpenAI, through their official SDKs, with API keys. Anthropic does not allow third-party apps to sign in with a Claude subscription (consumer terms since February 2026), and the user chose a key for OpenAI too. The parent picks which provider is asked first, the other answers when it is missing or failing, and one daily cap (default €2) covers both.
- **Layers.** Layer 0 answers plain commands without a model, layer 1 is the fast model with game tools and an `escalate` tool, layer 2 is the main model with every tool. Prompts and tools are cached, tools report players by number and never by name, and every call is recorded with its tokens and cost.
- **Administering the Pi** (*user*). Only through an allowlisted helper written in Python, outside the container, reached over a Unix socket. The parent confirms disruptive actions in the chat.
- **Storyteller** (*user*). It runs one campaign across all the games, keeps a story so far between sessions, runs on its own while the parent steers with short notes, pauses or stops it, and sees only game events: no names, audio, camera or children's words. The default character is "Kapitein Kompas" for ages 4 to 9, told to invent original characters and never use existing stories. The fast model makes a move at most every 25 seconds after events, or 50 when quiet.
- **Art director** (*user*). It changes look settings only (time of day, weather, light, a chapter title card) over each game's own picture-book scene. It generates no images, so the children's drawings and style stay. The storyteller writes an art brief with each chapter, and the parent can ask for a look in the chat.
- **Game designer** (*user*). It composes one plan in the plan format from existing games only, never code, checked against the game module like any other plan. The parent uses it from the Games page or the chat. Plans are whole sessions as data: a game, its parameters within the module's limits, the storyteller's allowed levers, a premise, an art brief and a checklist.
- **World builder** (*user*). It turns what the family imagines into a world on the shelf. A world is checked (readable colours, known fonts, real places only) and never activated by itself. See [the family's world](proposals/world.md).
- **Chat** (*user*). The director's chat runs and steers the story and proposes plans through tools (`story`, `design_game`, `use_plan`, `build_world`, `go_to_world`, `art`).
