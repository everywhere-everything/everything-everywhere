# Contributing to Machine Room

Machine Room is MIT licensed ([LICENSE](LICENSE)). By contributing you agree that your contribution is released under the same licence.

Families, makers and coding agents are all welcome. Every change is a pull request that a person reviews; nothing is merged or deployed automatically ([AGENTS.md](AGENTS.md), rule 8).

## Ways to contribute, easiest first

1. **A device report.** Plug a device into your Pi. If Machine Room does not know it, the setup page lists it as unknown under "Plugged into the Pi". Choose "Share this device", describe it, read the report and copy it into a new issue with the *Device report* template.
2. **A hardware result.** Much of the hardware support is untested on a real Pi ([runbook](docs/pi-setup.md)). Tell us what worked and what did not with the *Works on my Pi* template.
3. **Data.** A world (`app/shared/worlds.ts`) or a game plan (`app/shared/plans.ts`). Both are checked by code (`checkWorld`, `checkPlan`), so they are the easiest to review.
4. **A device adapter.** Support for a new kind of hardware. Coding agents: load the `add-device` skill (`.agents/skills/add-device/`).
5. **A game change or a new mechanic.** Propose it in `docs/proposals/` first.

## Rules

- **Never include family content.** No children's drawings, photos, voices, names or anything from a family's sessions. No USB serial numbers, network addresses, keys or passwords. Tests use made-up data ([privacy and safety](docs/privacy-safety.md)).
- **Make original work.** Never copy or trace other people's art, sounds or code. Record new assets, dependencies and their licences, and designs drawn from existing work, in [credits](docs/credits.md) ([ethics](docs/ethics.md)). Dependencies must have licences compatible with MIT.
- **Keep hardware specific.** A device keeps what makes it special; do not reduce it to generic buttons ([AGENTS.md](AGENTS.md), rule 5).
- **No unapproved code in a round.** AI proposes; checked data changes the game. A coding agent's edits reload live only in Build mode on a laptop, and reach a Pi only as a commit a person approved (rules 6 and 8, decision 112).
- **Say what was tested.** Report the commands you ran and the hardware you tried, and say what was not tried.
- **Small commits.** `yarn test` passes from the repository root.

## Getting started

Set up your own Machine Room first: see "Set up your own" in the [README](README.md). Coding agents start with `AGENTS.md` and the `machine-room-orientation` skill.
