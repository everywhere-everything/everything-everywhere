// Madscan's anchor cards (decision 92, docs/proposals/madscan.md): printed squares with a black-and-white code that
// the TV reads in the live picture from a phone, so a virtual thing can sit on each. Read with js-aruco2 (MIT).
import aruco from 'js-aruco2';
import { CARD_COUNT, type SeenCard } from './card-geometry.ts';

type Corner = { x: number; y: number };
type Marker = { id: number; corners: Corner[]; hammingDistance: number };
type Detector = { detect(image: Frame): Marker[] };
type Dictionary = { codeList: string[] };
const { AR } = aruco as { AR: { Detector: new (config: object) => Detector; Dictionary: new (name: string) => Dictionary } };

// 6 × 6 codes, any two at least 12 bits apart, so a card is not mistaken for another even when half read.
const CODE_SET = 'ARUCO_MIP_36h12';
export const CODE_CELLS = 6;
// The library's own match accepts up to 11 wrong bits, which finds cards in plain dark squares; this accepts two.
const MAX_WRONG_BITS = 2;
// The picture as a canvas gives it: RGBA, row by row.
export type Frame = { width: number; height: number; data: Uint8ClampedArray };

export function createCardReader(): (frame: Frame) => SeenCard[] {
  const detector = new AR.Detector({ dictionaryName: CODE_SET, maxHammingDistance: MAX_WRONG_BITS + 1 });
  return frame => detector.detect(frame)
    .filter(marker => marker.id < CARD_COUNT)
    .map(marker => ({ card: marker.id + 1, corners: marker.corners.map(({ x, y }) => ({ x, y })) as SeenCard['corners'] }));
}

// The card's code, row by row from its top left: true for a white cell. Inside a black ring one cell wide.
export function cardCode(card: number): boolean[][] {
  const bits = new AR.Dictionary(CODE_SET).codeList[card - 1];
  if (!bits || card > CARD_COUNT) throw new RangeError(`There is no card ${card}.`);
  return Array.from({ length: CODE_CELLS }, (_, row) => Array.from({ length: CODE_CELLS }, (_, column) => bits[row * CODE_CELLS + column] === '1'));
}
