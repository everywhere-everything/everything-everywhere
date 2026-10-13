---
name: nasa-public-domain
description: Find NASA images that Machine Room may use (NASA's own, public domain in the US, no partners, people or insignia), screen them, and save chosen ones with their rights record into the family's art library. Use when looking for space, Moon, Earth, planet or nebula pictures for the games, the art director or title cards.
---

# NASA public-domain images

Finds pictures in the NASA Image and Video Library (`images-api.nasa.gov`, no key needed) that the project may use, and records where each came from. It follows [the ethics](../../../docs/ethics.md) and [credits](../../../docs/credits.md) rules: every image is credited, checked by a person before a child sees it, and never presented as the family's own.

## What counts as usable

From [NASA's media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/):

- NASA material is "generally not subject to copyright in the United States", and NASA should be acknowledged as the source.
- These exceptions are what the screen rejects:
  - **Partner and third-party material.** NASA's permission to use it does not pass on. ESA's Hubble and Webb images are CC BY, not public domain. University, observatory, agency and press-agency images belong to their owners.
  - **NASA's insignia, logotype and identifiers.** These are not public domain.
  - **Identifiable people.** Privacy and publicity rights apply.
  - **Anything that implies NASA endorses something.**

The screen in `find.py` turns that into rules. The verdicts are:

| Verdict | Meaning |
| --- | --- |
| `usable` | Credit is NASA alone (a NASA centre, or JPL / JPL-Caltech). No partner, joint mission, people or marks are mentioned anywhere in the record |
| `check` | Usable on the record, but the description mentions people ("photographed by the crew"). Look at the picture before keeping it |
| `no` | A partner credit, a third party anywhere in the text, a joint mission (Hubble, Webb, SOHO, Cassini and others, even when NASA's record names no partner), people in the title or keywords, or NASA marks |

The screen is deliberately cautious, and it is only a filter. A person still decides.

## Steps

1. **Search**, in English, as NASA describes things:

   ```sh
   python3 .agents/skills/nasa-public-domain/find.py search "moon surface crater" --pages 2
   python3 .agents/skills/nasa-public-domain/find.py search "aurora" --all   # also shows what was rejected and why
   ```

2. **Look before choosing.** Download the thumbnails (`https://images-assets.nasa.gov/image/<nasa_id>/<nasa_id>~thumb.jpg`) into `.local/tmp/` and view them. Leave out anything that could frighten young children: an eye-like nebula, harsh close-ups, wreckage, launch accidents. Also leave out anything showing people or NASA marks the screen missed, and anything that wouldn't sit well behind a picture-book game.
3. **Fetch** the chosen ones:

   ```sh
   python3 .agents/skills/nasa-public-domain/find.py fetch as08-14-2506 PIA13014
   python3 .agents/skills/nasa-public-domain/find.py list
   ```

   Each image goes to `.local/art-library/nasa/<nasa_id>/`, as `image.jpg` (the large rendition, enough for a 1080p TV) and `meta.json`. `meta.json` records the source page, file URL, title, date, NASA centre, credit line ("NASA" or "NASA/JPL-Caltech"), the rights note, what to look for, and `review: "pending"`. `.local/art-library/library.json` indexes them.
4. **Review with the parent.** Show the pictures. Set `review` to `approved` or `rejected` in `meta.json` and `library.json`, and add `tags` (mood and place words, such as "moon", "night", "calm") so the art director can choose by brief later. Only `approved` images may be used.
5. **Before use:** pass the picture through the picture-book treatment (`scripts/art/stylise-background.sh`) so it sits behind the game like the family's backgrounds. Then add a row to `docs/credits.md` when it ships in a build or the repository: title, NASA id, link, credit line.

## Where the library lives

The library is kept in ignored `.local/art-library/`, like the family's art: not committed and not in the public repository. Whether a shared, curated library should ship with the platform, or each family builds its own, is still open ([decision 60](../../../docs/decisions.md)). The `meta.json` records work either way.

## Tests

`python3 -m unittest discover -s .agents/skills/nasa-public-domain -p 'test_*.py'` (also part of `yarn test:art`). Searches and downloads need the internet. The tests don't.
