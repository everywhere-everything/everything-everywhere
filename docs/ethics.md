# Ethics

How Machine Room treats other people's work, the children's work, and the children themselves. Who and what we drew on is recorded in [credits](credits.md). Privacy rules are in [privacy and safety](privacy-safety.md).

## Other people's work

- **Make our own.** Artwork, characters, levels, sounds, music, icons and text in this repository are made for Machine Room: drawn by the family, drawn in code, or synthesised, with vetted public-domain works (below) as the one exception. We do not copy, trace, sample or screenshot other people's work into the project, and we do not include it in a build.
- **Ideas and conventions are fair to build on; expression is not.** A genre (a platformer), a mechanic (catching with a net, freezing when watched) or a playground game is common ground. A specific character, level layout, sprite, melody, logo or distinctive look is someone's work. When something we make leans on an existing game or book, we say so in [credits](credits.md), and say what we took and what we deliberately left out.
- **Public domain, vetted and credited.** Works that are truly in the public domain may be used, such as NASA's own images, found with the [NASA public-domain skill](../.agents/skills/nasa-public-domain/SKILL.md). Each is checked by a person before a child sees it, credited with its source, and never presented as the family's own. Labels online are often wrong, so the rights record comes from the source itself, and partner, people and insignia exceptions are left out.
- **References stay references.** A picture used to agree on a style (such as the children's book page behind the picture-book look) is not stored in the build or the repository, and nothing is traced from it.
- **No "in the style of" a living artist.** We do not ask an AI model or a person to imitate a named living artist or a recognisable house style.
- **Names and trademarks.** Product names (PlayStation, DualSense, Stream Deck, Raspberry Pi) are used only to say what hardware works. No logos, button glyph artwork or brand styling, and nothing suggests endorsement.
- **Code and data.** Third-party code arrives only as declared dependencies, with their licences listed in [credits](credits.md). Hardware facts (such as the DualSense report layout) are written from public documentation in our own code, and the sources are credited. Code is never pasted from projects with incompatible licences.

## AI-made content

AI models (Codex, Claude) write much of this project's code and design text, and once produced an image (a cleaned trace of a child's drawing). A model's output can resemble its training material without anyone noticing, so:

- An agent says plainly when an idea or design came from the model rather than from the family or a named source, and lists what it resembles.
- AI-made images and sounds are recorded in [credits](credits.md) with how they were made. They are reviewed by a person before use.
- When something looks closer to an existing work than to common ground, change it or drop it.

## The children's work

- The drawings, voices and photos belong to the family. They stay in ignored `.local/` and never enter the repository, the Docker image's registry, logs or shared links (rules 7 and 8 in [AGENTS.md](../AGENTS.md)).
- Keep the children's lines, shapes and colours. Cleaning a drawing (cutting it out, removing paper texture) is fine; restyling or "improving" it is not, unless the child asks.
- The children are credited as the artists in the family's own copy. Public credits name them only with a parent's consent.

## Playing

- Co-operative by default: players win or lose together, never against each other. No ads, no purchases, no streaks and nothing that nags to keep playing.
- A round may have a time limit or end early, as the cockpit's two-minute flight and asteroid crash do. The consequence stays mild: players keep what they gathered, nobody is out of the game, nobody is blamed, and the next round is one press away.
- A parent can stop, pause or end any game at any time, from the TV, the director or the Stream Deck.
- Motion games need space: remind players to hold controllers firmly and keep clear of each other and the TV.
- Avoid rapid full-screen flashing. Light bar flashes and screen effects stay short and gentle.

## Open questions

- The project is MIT licensed. Dependencies must have licences compatible with it, listed in [credits](credits.md).
- Whether public credits ever name the children.
- Whether a curated public-domain library belongs to the platform (shipped and shared) or to each family.

## Decisions

- **Public-domain works** (*user*). Vetted public-domain works may be used, each credited and reviewed by a person. The `nasa-public-domain` skill screens NASA's library for NASA's own images: no partner or joint-mission material, no people, no insignia. Chosen images are saved with their rights record into the ignored `.local/art-library/`, per family.
- **Playing together** (*user*). Games are co-operative: players win or lose together and never against each other. A round may have a time limit or end early, but players keep what they gathered, nobody is out or blamed, and the next round is one press away.
- **Licence.** The repository is MIT. It never covers a family's own drawings, photos or voices.
