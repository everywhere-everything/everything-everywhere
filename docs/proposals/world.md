# The family's world

Status: **the world builder and the AI agents that read a world were removed; worlds are edited by hand.** Earlier status: **steps 1 and 2 built**. Raised 2026-10-13.

The user: every game is set in a world, partly built by the family, and all games take place in that world, consistent with its theme (bright and colourful, nature, space or danger are examples, not a fixed list). The world works through into the UI of everything, including the director.

## What changes

Until now each game had its own setting: the cockpit is a spacecraft, Firefly Jar is a garden at night, the platformer is the games cupboard. The vision said "distinct anthology worlds, not one shared lore or visual style".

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

- **TV games**: each game draws its scene from the active theme kit, with the family's art where present. The picture-book ink and watercolour medium stays the same across themes; the palette and subjects change.
- **Phone app**: palette, type and words ("Pilot" becomes "Captain" in a balloon), the world's name on the start screen.
- **Director**: palette, type, panel shapes and a world header; game panels use the world's words. The setup page stays plain and readable, with only the palette.
- **Stream Deck and Pico**: key icons and NeoPixel colours from the palette.
- **Agents**: the storyteller, designer and art director get the world (theme, vocabulary, lore, places) as a fixed part of their cached prompt, so every chapter, plan and look fits it.
- **Setup**: a World page where the family names the world, picks the theme, names places and adds characters.

## Choices (answered 2026-10-13)

1. **A shelf of worlds**, one active at a time. Chosen.
2. **Real scenes**, and families design infinite worlds, so the **world builder is an AI agent**. Chosen. Since no model-written code runs during play, games draw a world from data: a fixed kit of drawable parts (craft bodies, skies, far layers, particles, targets, destinations, things to catch) that the builder composes and the game draws.
3. **The full look everywhere**, the setup page included. Chosen.
4. **"Danger"** for young children: exciting peril (storms, lava, a sleeping dragon) rather than frightening. The storyteller keeps "never scary".
5. **Space first**: the current space cockpit is where the parts kit starts.

## Steps

1. **Built.** World data and the shelf in the database, a Worlds panel on the setup page, the world's colours, letters, corners, emblem and words on the director, setup page and phone.
2. **Built.** The world builder agent (a brief from the family, out comes a checked world), and the world in the storyteller's, designer's and art director's prompts. Each world has a motif drawn behind page headers.
3. Scenes from data: a parts kit the games draw, starting with the space cockpit, then Firefly Jar and the platformer; the builder composes scenes from it. The Stream Deck and the Pico's idle lights take the world's colours.

## Decisions

- **Worlds** (*user*). Every game is set in the family's world, partly built by the family and consistent with its theme, and the world reaches the UI of everything, including the director. There is a shelf of worlds with one active, which narrows the discovery decision on an anthology of distinct worlds: the shelf is the anthology, and within a world every game shares one setting. The first world is space.
- **Looks.** Each world has a motif (stars, leaves, bubbles, embers, confetti or snow) drifting in its own colours, not emoji emblems (*user*). Worlds never use a serif font: the `storybook` letters were removed and `typewriter` is a sans-serif monospace stack (*user*). Games keep one name in every world, and worlds carry their name, kind and words in Dutch (*user*).
- **Fixed colours.** The part colours (red, yellow, green, blue) and the firefly colours stay fixed, because they match real buttons and objects.
- **The TV wears the world at once.** Every TV game page paints the world's palette, type and shape the moment a session message arrives. The picture-book scenes themselves are still fixed.
