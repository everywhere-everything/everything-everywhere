// Where Madscan's anchor cards are in a picture, without the reader itself (app/shared/anchor-cards.ts), so the
// server and the phones can share the rules without loading it.
// Cards are numbered from 1; card n carries code n - 1.
export const CARD_COUNT = 24;

export type Point = { x: number; y: number };
// A card in the picture. `corners` go clockwise from the card's top left as printed, in the frame's pixels.
export type SeenCard = { card: number; corners: [Point, Point, Point, Point] };

export const centre = (card: SeenCard): Point => ({
  x: card.corners.reduce((sum, corner) => sum + corner.x, 0) / 4,
  y: card.corners.reduce((sum, corner) => sum + corner.y, 0) / 4,
});

// The mean length of the card's sides in pixels: how big it looks, so how close the camera is.
export function side(card: SeenCard): number {
  return card.corners.reduce((sum, corner, i) => {
    const next = card.corners[(i + 1) % 4];
    return sum + Math.hypot(next.x - corner.x, next.y - corner.y);
  }, 0) / 4;
}
