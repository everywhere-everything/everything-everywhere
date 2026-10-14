import test from 'node:test';
import assert from 'node:assert/strict';
import { LookLayer } from '../look.ts';
import { USUAL_LOOK, type Look } from '../protocol.ts';

// A canvas that does nothing but remember the text it was asked to write.
function fakeCanvas() {
  const texts: string[] = [];
  const noop = () => {};
  const context = new Proxy({ canvas: { width: 1280, height: 720 }, measureText: () => ({ width: 200 }), fillText: (text: string) => { texts.push(text); } } as Record<string, unknown>, {
    get: (target, key) => (key in target ? target[key as string] : noop),
    set: (target, key, value) => { target[key as string] = value; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { context, texts };
}
const titled = (title: string | null): Look => ({ ...USUAL_LOOK, title });

test('a title card shows when a round starts and fades after a few seconds', () => {
  const { context, texts } = fakeCanvas();
  const layer = new LookLayer();

  layer.roundStarted(1000);
  layer.draw(context, titled('Chapter one'), 1500);
  layer.draw(context, titled('Chapter one'), 20000);

  assert.deepEqual(texts, ['Chapter one']);
});

test('a title that arrives well after the round started still shows', () => {
  const { context, texts } = fakeCanvas();
  const layer = new LookLayer();

  layer.roundStarted(1000);
  layer.draw(context, USUAL_LOOK, 30000);
  layer.draw(context, titled('A late chapter'), 31000);

  assert.deepEqual(texts, ['A late chapter']);
});

test('a changed title shows again, and an unchanged one does not repeat', () => {
  const { context, texts } = fakeCanvas();
  const layer = new LookLayer();

  layer.draw(context, titled('One'), 1000);
  layer.draw(context, titled('One'), 20000);
  layer.draw(context, titled('Two'), 40000);

  assert.deepEqual(texts, ['One', 'Two']);
});
