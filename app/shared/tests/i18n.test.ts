import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, MESSAGES, roomName, roomOf, translate, type MessageKey } from '../i18n.ts';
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

test('the room is named after the players, in each language', () => {
  assert.equal(roomName(['Max', 'Finn', '', ''], 'en'), 'Max & Finn’s Machine Room');
  assert.equal(roomName(['Max', 'Finn', '', ''], 'nl'), 'Max & Finns machinekamer');
  assert.equal(roomName(['Max', '', '', ''], 'nl'), 'Max’ machinekamer');
  assert.equal(roomName(['Anna', '', '', ''], 'nl'), 'Anna’s machinekamer');
  assert.equal(roomName(['Sam', 'Thomas', '', ''], 'en'), 'Sam & Thomas’ Machine Room');
  assert.equal(roomName(['Ada', 'Bo', 'Cas', ''], 'en'), 'Ada, Bo & Cas’ Machine Room');
  assert.equal(roomName(['', '', '', ''], 'nl'), 'Machinekamer');
  assert.equal(roomName([' ', '', '', ''], 'en'), 'Machine Room');
});

test('only people in the room\'s name are named on the title screens', () => {
  const people = [{ name: 'Max', title: 'in-title' as const }, { name: 'Mum', title: 'not-in-title' as const }, { name: 'Finn', title: 'in-title' as const }];

  assert.equal(roomOf(people, 'en'), 'Max & Finn’s Machine Room');
  assert.equal(roomOf(people, 'nl'), 'Max & Finns machinekamer');
});
