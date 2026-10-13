# Gamekeeper

Status: **first version, decided for the prototype** (decision 56). The parent's AI partner: a chat beside the director that can look at and run the games, and look after the Pi.

## Signing in

On the setup page, under **Gamekeeper**:

- **Claude**: an API key from <https://console.anthropic.com>, paid per use. Anthropic's consumer terms (since February 2026) do not allow other apps to sign in with a Claude Free, Pro or Max subscription, so there is no "sign in with Claude".
- **ChatGPT**: **Sign in with ChatGPT**, OpenAI's sign-in for open-source, locally run apps. Usage counts against the family's ChatGPT plan, with no API bill. OpenAI only returns the sign-in to `http://127.0.0.1:1455/auth/callback`, which is not the Pi, so the last page does not load: copy its whole address into the setup page and press **Finish sign-in**. The setup page then lists the plan's models for the fast and main layers.

Keys and sign-in tokens are kept in the Pi's database and never shown again. Agents must not ask for or handle them.

## Layers

Each question goes as far down this list as it needs:

| Layer | Who answers | Can do | Cost |
| --- | --- | --- | --- |
| 0 | No model: plain commands such as "start", "stop", "kies cockpit", "muziek uit", "status" (Dutch or English) | Start, stop, choose a game, music, a status summary | Free, instant, offline |
| 1 | Fast model: Claude Haiku 5.5 at low effort, or the ChatGPT plan's chosen fast model | Look (status, activity log) and run the games (levers, swap, music); hands harder questions on with `escalate` | Haiku 5.5: $0.10 in / $0.50 out per million tokens |
| 2 | Main model: Claude Opus 5.5 at medium effort (with Anthropic's server-side fallback on a refusal), or the plan's main model | Everything in layer 1, plus the Pi through the helper | Opus 5.5: $4 in / $20 out per million tokens |

To keep calls small and cheap:

- The system prompts and tool definitions never change, and are marked for Claude's prompt cache, so repeat turns read them at a tenth of the price.
- The model sees the last 16 chat lines as plain text. Tool calls and their results stay inside the turn that made them.
- Tool results are short, plain summaries.

## Usage and cost

- **Every answer** in the chat says which layer and model handled it, how many tokens it took (and how many came from the cache), and what it cost in euros, or "free", or "ChatGPT plan".
- **The chat header** shows today's spending against the daily cap, with a small bar that turns red past 80%.
- **The setup page** shows a usage table for today, the last 7 days and the last 30 days: answers, how many each layer handled, tokens in and out, the share read from the cache, and cost in euros and dollars. Below it is the last 30 days by model.
- **The daily cap** (default €2, set on the setup page with the dollar-to-euro rate) applies to Claude. Once today's Claude spending reaches it, the gamekeeper uses ChatGPT if it is signed in, or answers only layer-0 commands until midnight, and logs it in the activity log. A layer-1 answer that wants layer 2 is checked against the cap again first.
- Every call is a row in the database's `ai_usage` table (time, provider, model, layer, tokens, cost).

## Looking after the Pi

The main model may use the **Pi helper** (`scripts/pi/machine-room-helper.py`). This is a Python service running as the desktop user outside the container, on a Unix socket mounted into the container. It only knows fixed actions and takes no arguments, so nothing the model writes reaches a shell:

| Action | What it runs | Asks first |
| --- | --- | --- |
| health | `vcgencmd` temperature and throttling, `uptime`, `df`, `free` | No |
| tv-logs | The TV service's last 40 journal lines | No |
| services | The TV service's status and the container | No |
| restart-tv | `systemctl --user restart machine-room-tv.service` | Yes |
| restart-server | `docker restart machine-room` | Yes |
| reboot | `systemctl reboot` | Yes |
| shutdown | `systemctl poweroff` | Yes |

For "Asks first", the chat shows Yes and No buttons. No answer within two minutes counts as no. What was done is written to the activity log. `--setup` installs and enables the helper (`machine-room-helper.service`, with lingering so it runs without a login), and deploy mounts its socket.

## Privacy

- The parent's chat goes to the chosen provider.
- Tool results describe players by number ("players with a name: 2 of 4"), never by name. The gamekeeper is told not to ask for children's names or personal details.
- Children's speech, drawings and photos are never given to the gamekeeper.
- The chat is kept in the Pi's database until **Clear**.

## Code

- `server/src/gamekeeper/`: `gamekeeper.ts` (layers, budget, confirmation, history), `local.ts` (layer 0), `tools.ts`, `claude.ts` (`@anthropic-ai/sdk`), `chatgpt.ts` (`openai`, sign-in), `pricing.ts`.
- Pi helper: `server/src/helper.ts` (client) and `scripts/pi/machine-room-helper.py`.
- Director: `director/src/ChatPanel.vue` and `GamekeeperSetupPanel.vue`.
- Tests use pretend providers; no real model has been called yet.

Untested:
- Any real model call.
- The ChatGPT sign-in against a real account. The callback's `client_id` parameter and the refresh request are inferred from OpenAI's guide, which does not spell them out.
- The helper on the Pi.
