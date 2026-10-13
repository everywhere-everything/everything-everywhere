import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, MESSAGES, translate, type MessageKey } from '../i18n.ts';
import { PHRASES } from '../phrases.ts';

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();

test('every language has every message, with the same placeholders as English', () => {
  const keys = Object.keys(MESSAGES.en) as MessageKey[];

  for (const language of LANGUAGES) {
    assert.deepEqual(Object.keys(MESSAGES[language]).sort(), [...keys].sort(), language);
    for (const key of keys) assert.deepEqual(placeholders(MESSAGES[language][key]), placeholders(MESSAGES.en[key]), `${language} ${key}`);
  }
});

test('every language has the same narrator sentences', () => {
  const ids = Object.keys(PHRASES.en).sort();

  for (const language of LANGUAGES) assert.deepEqual(Object.keys(PHRASES[language]).sort(), ids, language);
});

test('placeholders are filled in, and unknown ones are left visible', () => {
  const filled = translate('nl', 'phone.waiting', { title: 'Cockpit' });
  const missing = translate('en', 'phone.waiting');

  assert.equal(filled, 'Wachten op het spel Cockpit…');
  assert.equal(missing, 'Waiting for the {title} game…');
});
