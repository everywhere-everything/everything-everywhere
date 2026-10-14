# Madscan

Status: **first version built** (decisions 91, 92, 95 and 96). Tried on the Pi with a phone on 2026-10-14: the TV read the cards and the eggs could be found. Not yet played with the family; the reading distance and the delay are not yet measured. The design, what comes next and the questions are in the [proposal](../proposals/madscan.md).

An egg hunt through the house. The searcher walks around with a phone, its camera live on the TV. Virtual eggs sit on printed cards around the house. Only the TV can see them, so the sitter on the sofa shouts the way: "Left! Closer! There, on the shelf!"

## Before playing

1. **Allow the camera** on the setup page under "Madscan camera": "During a Madscan round". Until then the phone's camera never reaches the TV. Name rooms that are out of bounds; the TV and the searcher's phone show them.
2. **Print the cards.** Each card is a black-and-white code in a white square, two to an A4 page. Print cards 1 and 2 from the Dev lab's printer experiment, or the cards that hold eggs from the Live panel ("Print these cards"). The family can colour the border, never the white edge or the code. Hang them flat where they can be seen.
3. **Hide the eggs** from the director's Live panel: choose a card and an egg (golden, striped, spotted, starry, rainbow or silver). Eggs stay where they are between rounds and restarts until they are taken away.

## A round

- Start as any game: the director's Start, Enter on the TV, or the Stream Deck.
- The searcher is the phone in the left or right seat, as the Live panel and the Stream Deck's swap key set. The other seat's phone tells its player to watch the TV.
- The searcher presses "Turn on my camera". The phone shows its camera with "The TV can see this"; the TV shows the picture big with a red LIVE sign, the clock and the list of eggs to find.
- The TV reads the cards in the picture about ten times a second and draws each egg standing on its card, tilted and sized with it.
- The searcher presses **Grab!** when the sitter says so. If an egg is near the middle of the picture and its card looks big enough (close), it is caught: it sparkles away on the TV, is ticked off the list, and the phone says "Got it!". Otherwise the TV and phone say "Nothing there"; nothing is lost.
- A card the TV cannot read can be marked "Found it" on the director, on trust.
- The round ends when every egg is found or the time runs out (five minutes; the plan's "Seconds to find the eggs" changes it). The camera stops and the TV shows how many were found.

## Privacy

The picture goes straight from the phone to the TV over the home Wi-Fi (WebRTC). The Pi only passes on how the two find each other, and only during a Madscan round, once a parent allowed it, and only from the searcher's phone. Nothing is recorded, stored, logged or sent outside the house; the cards are read on the TV from the picture as it plays. The camera stops when the round ends, when the searcher turns it off, and when the phone's page is hidden. People other than the searcher may appear in the picture.

## Playing it

- **TV keys:** Enter starts; G grabs, as the searcher's phone does, to try the game without a phone.
- **Stream Deck:** Start, Swap places, Switch game.
- **Storyteller:** may ask the players to swap places.

## Limits of this first version

- How far away a real card can be read is not yet measured: on drawn test pictures a card needs to be about 64 pixels across in a 640-pixel picture. Cards are printed large for that reason.
- The sitter's arrows and warmer/colder buttons (step 3 of the proposal) are not built; the sitter shouts.
- Only eggs, only on their cards: nothing beside or above a card yet.
