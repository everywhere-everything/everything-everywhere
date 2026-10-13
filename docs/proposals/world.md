# The family's world

Status: **proposal, waiting for the user's choices**. Raised 2026-10-13.

The user: every game is set in a world, partly built by the family, and all games take place in that world, consistent with its theme (bright and colourful, nature, space or danger are examples, not a fixed list). The world works through into the UI of everything, including the director.

## What changes

Until now each game had its own setting: the cockpit is a spacecraft, Firefly Jar is a garden at night, the platformer is the games cupboard. The vision said "distinct anthology worlds, not one shared lore or visual style" (decision 19).

With a world, the setting moves out of the games and into one shared object. A game becomes a *kind of play* (fly and repair, catch, run and jump); the world decides what it looks and sounds like and what things are called. The anthology can stay as a shelf of worlds, with one world active at a time.

## The world as data

| Part | Examples | Who makes it |
| --- | --- | --- |
| Name and theme | "Mossbeard Forest", theme `nature` | Family, picked or named |
| Palette and type | Paper, ink, four accent colours, a font | Theme kit, family can tweak colours |
| Vocabulary | The cockpit's craft is a spacecraft, a hot-air balloon, a submarine; rings are rings, clouds or bubbles; the station is a space station, a treehouse, a harbour | Theme kit, the designer can rename within it |
| Places | The family's real places as world places: the sofa is the Bridge, the hallway is the Engine Room | Family (inventory places get a world name) |
| Characters and art | Drawn characters, the player's figure, objects | Children (local only, never committed) |
| Sound | Music feel, playlist, voice style, ambience | Theme kit plus family playlists |
| Lore | A few lines of what is true here, and the story so far | Family and storyteller |

A **theme kit** is hand-made, in code, and fixed: what each game draws in that theme, its palette, vocabulary and look defaults. Models never draw or write code; they pick words and looks within the kit (AGENTS.md rule 6).

## Where it shows

- **TV games**: each game draws its scene from the active theme kit, with the family's art where present. The picture-book ink and watercolour medium (decision 37) stays the same across themes; the palette and subjects change.
- **Phone app**: palette, type and words ("Pilot" becomes "Captain" in a balloon), the world's name on the start screen.
- **Director**: palette, type, panel shapes and a world header; game panels use the world's words. The setup page stays plain and readable, with only the palette.
- **Stream Deck and Pico**: key icons and NeoPixel colours from the palette.
- **Agents**: the storyteller, designer and art director get the world (theme, vocabulary, lore, places) as a fixed part of their cached prompt, so every chapter, plan and look fits it.
- **Setup**: a World page where the family names the world, picks the theme, names places and adds characters.

## Open choices for the user

1. **One world or a shelf of worlds**, one active at a time? (Recommendation: a shelf, so decision 19 survives.)
2. **How far the games change per theme**: palette and words only, or real per-theme scenes (a balloon in the nature world)? (Recommendation: real scenes, built theme by theme, starting with one.)
3. **How far the director changes**: palette and header only, or the full world look? (Recommendation: full look on the director page, plain setup page.)
4. **"Danger"** for young children: exciting peril (storms, lava, a sleeping dragon) rather than frightening. The storyteller keeps "never scary".
5. **Which themes first**, and whether the current space cockpit becomes the space kit.

## Steps, once agreed

1. World data in the database, a World page in setup, the palette and words on the director, phone, Stream Deck and Pico.
2. Agents get the world in their prompts; plans and chapters are checked against its vocabulary.
3. Theme kits for the games, one theme at a time, starting with the one the family picks.
