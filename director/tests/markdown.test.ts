import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBlocks, parseInline } from '../src/markdown.ts';

test('paragraphs, headings, lists and code blocks become blocks', () => {
  const source = '## Tonight\nA calm game.\nStill the same paragraph.\n\n- Cockpit\n- Firefly Jar\n  with rain\n\n1. Start\n2. Stop\n\n```\nreboot\n```';

  const blocks = parseBlocks(source);

  assert.deepEqual(blocks.map(block => block.kind), ['heading', 'paragraph', 'list', 'list', 'code']);
  assert.deepEqual(blocks[1], { kind: 'paragraph', children: [{ kind: 'text', text: 'A calm game.\nStill the same paragraph.' }] });
  assert.deepEqual(blocks[2], { kind: 'list', ordered: false, items: [[{ kind: 'text', text: 'Cockpit' }], [{ kind: 'text', text: 'Firefly Jar' }, { kind: 'text', text: ' with rain' }]] });
  assert.equal(blocks[3].kind === 'list' && blocks[3].ordered, true);
  assert.deepEqual(blocks[4], { kind: 'code', text: 'reboot' });
});

test('bold, italics, code and links inside a line, while snake_case stays as it is', () => {
  const inline = parseInline('**Pi** is *warm*: see `get_status` and [the docs](https://example.org) about load_average');

  assert.deepEqual(inline, [
    { kind: 'strong', children: [{ kind: 'text', text: 'Pi' }] },
    { kind: 'text', text: ' is ' },
    { kind: 'em', children: [{ kind: 'text', text: 'warm' }] },
    { kind: 'text', text: ': see ' },
    { kind: 'code', text: 'get_status' },
    { kind: 'text', text: ' and ' },
    { kind: 'link', href: 'https://example.org', children: [{ kind: 'text', text: 'the docs' }] },
    { kind: 'text', text: ' about load_average' },
  ]);
});

test('links that are not http or https keep only their text, and markup is just text', () => {
  const inline = parseInline('[click](javascript:alert(1)) <img src=x onerror=alert(1)>');

  assert.equal(inline.some(node => node.kind === 'link'), false);
  assert.deepEqual(inline, [{ kind: 'text', text: 'click) <img src=x onerror=alert(1)>' }]);
});

test('an answer still streaming in, with an open code block or bold, does not break', () => {
  assert.deepEqual(parseBlocks('Look:\n```\nhealth'), [
    { kind: 'paragraph', children: [{ kind: 'text', text: 'Look:' }] },
    { kind: 'code', text: 'health' },
  ]);
  assert.deepEqual(parseInline('**Half'), [{ kind: 'text', text: '**Half' }]);
});
