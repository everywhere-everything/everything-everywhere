// The narrator's fixed sentences, in each language. Only these may be sent to ElevenLabs (decision 52): they hold
// no names and nothing a child said. Sentences with a name are spoken by Piper on the Pi.
import type { FetchObject, FireflyColour, PartColour, RepairAction } from './protocol.ts';
import type { Language } from './i18n.ts';
import type { DeviceKind } from './capabilities.ts';

type Names<K extends string> = Record<K, string>;
type Colours = { part: Names<PartColour>; firefly: Names<FireflyColour>; object: Names<FetchObject> };

const COLOURS: Record<Language, Colours> = {
  nl: {
    part: { red: 'rode', yellow: 'gele', green: 'groene', blue: 'blauwe' },
    firefly: { gold: 'gouden', blue: 'blauwe', pink: 'roze', green: 'groene' },
    object: { cup: 'een kop', bottle: 'een fles', book: 'een boek', 'teddy-bear': 'een knuffelbeer', banana: 'een banaan', apple: 'een appel', spoon: 'een lepel', bowl: 'een kom', backpack: 'een rugzak', clock: 'een klok' },
  },
  en: {
    part: { red: 'red', yellow: 'yellow', green: 'green', blue: 'blue' },
    firefly: { gold: 'golden', blue: 'blue', pink: 'pink', green: 'green' },
    object: { cup: 'a cup', bottle: 'a bottle', book: 'a book', 'teddy-bear': 'a teddy bear', banana: 'a banana', apple: 'an apple', spoon: 'a spoon', bowl: 'a bowl', backpack: 'a backpack', clock: 'a clock' },
  },
};

// How to do each repair with the device cast for it, said after the breakdown: "cockpit-use-dial-music-keyboard".
// No player's name (worlds rename the engineer) and never the code.
const USE: Record<Language, Record<RepairAction['kind'], Partial<Record<DeviceKind, string>>>> = {
  nl: {
    tighten: {
      phone: 'Tik de code in op de telefoon.', keyboard: 'Typ de code op het toetsenbord.', 'pico-panel': 'Druk de code in op de knoppenkast.',
      'stream-deck': 'Druk de code in op de Stream Deck.', dualsense: 'Druk de code in op de controller.', gamepad: 'Druk de code in op de controller.',
      parent: 'Een ouder tikt de code in vanuit de regie.',
    },
    dial: {
      phone: 'Stel de druk in op de telefoon.', 'music-keyboard': 'Stel de druk in op het muziekkeyboard.', dualsense: 'Stel de druk in met de trekker van de controller.',
      keyboard: 'Stel de druk in op het toetsenbord.', parent: 'Een ouder stelt de druk in vanuit de regie.',
    },
    part: {
      phone: 'Laat de camera van de telefoon de goede kleur zien.', dualsense: 'Houd R1 vast en druk op de goede kleur op de controller.',
      webcam: 'Laat de camera de goede kleur zien.', parent: 'Een ouder bevestigt de kleur vanuit de regie.',
    },
    object: { phone: 'Laat het aan de camera van de telefoon zien.', parent: 'Een ouder bevestigt het voorwerp vanuit de regie.' },
  },
  en: {
    tighten: {
      phone: 'Tap the code in on the phone.', keyboard: 'Type the code on the keyboard.', 'pico-panel': 'Press the code on the button panel.',
      'stream-deck': 'Press the code on the Stream Deck.', dualsense: 'Press the code on the controller.', gamepad: 'Press the code on the controller.',
      parent: 'A parent enters the code on the director.',
    },
    dial: {
      phone: 'Adjust the pressure on the phone.', 'music-keyboard': 'Adjust the pressure on the music keyboard.', dualsense: 'Adjust the pressure with the controller\'s trigger.',
      keyboard: 'Adjust the pressure on the keyboard.', parent: 'A parent sets the pressure on the director.',
    },
    part: {
      phone: 'Show the right colour to the phone\'s camera.', dualsense: 'Hold R1 and press the right colour on the controller.',
      webcam: 'Show the right colour to the camera.', parent: 'A parent confirms the colour on the director.',
    },
    object: { phone: 'Show it to the phone\'s camera.', parent: 'A parent confirms the object on the director.' },
  },
};
const uses = (language: Language) => Object.fromEntries(Object.entries(USE[language]).flatMap(([kind, devices]) =>
  Object.entries(devices).map(([device, text]) => [`cockpit-use-${kind}-${device}`, text])));

const perColour = <K extends string>(prefix: string, names: Names<K>, text: (name: string) => string) =>
  Object.fromEntries(Object.entries<string>(names).map(([key, name]) => [`${prefix}-${key}`, text(name)]));

const nl = (): Record<string, string> => ({
  'cockpit-start': 'Drie, twee, één... lancering!',
  ...perColour('cockpit-loose', COLOURS.nl.part, name => `Het ${name} onderdeel heeft een resetcode nodig! Piloot, lees de code voor.`),
  ...perColour('cockpit-worn', COLOURS.nl.part, name => `Het ${name} onderdeel is versleten!`),
  ...perColour('cockpit-fetch', COLOURS.nl.object, name => `Een onderdeel moet vervangen worden! Zoek ${name}.`),
  'cockpit-pressure': 'De druk klopt niet!',
  ...uses('nl'),
  'cockpit-crash': 'Boem! We raakten een asteroïde!',
  'cockpit-exploded': 'Boem! De motor is ontploft!',
  'cockpit-fixed': 'Gerepareerd! Goed gedaan.',
  'cockpit-swap': 'Wisselen! Ga op elkaars plek zitten.',
  'cockpit-docked': 'Aangemeerd bij het ruimtestation. Hoera!',
  'cockpit-level-up': 'Het volgende level staat open!',
  'cockpit-party': 'Hoera! Alle levels gehaald. Feest!',
  'firefly-start': 'Vang de vuurvliegjes!',
  'firefly-owl-awake': 'Sst! De uil is wakker. Niet bewegen!',
  'firefly-owl-asleep': 'De uil slaapt weer.',
  'firefly-rain': 'Het begint te regenen.',
  ...perColour('firefly-only', COLOURS.nl.firefly, name => `Vang alleen de ${name} vuurvliegjes!`),
  'firefly-any': 'Alle kleuren mogen weer.',
  'firefly-full': 'De pot is vol! Wat een licht!',
  'voice-test': 'Hallo! Ik ben de verteller van de machinekamer.',
});

const en = (): Record<string, string> => ({
  'cockpit-start': 'Three, two, one... lift off!',
  ...perColour('cockpit-loose', COLOURS.en.part, name => `The ${name} part needs its reset code! Pilot, read out the code.`),
  ...perColour('cockpit-worn', COLOURS.en.part, name => `The ${name} part is worn out!`),
  ...perColour('cockpit-fetch', COLOURS.en.object, name => `A part needs swapping! Find ${name}.`),
  'cockpit-pressure': 'The pressure is wrong!',
  ...uses('en'),
  'cockpit-crash': 'Boom! We hit an asteroid!',
  'cockpit-exploded': 'Boom! The engine blew up!',
  'cockpit-fixed': 'Fixed! Well done.',
  'cockpit-swap': 'Swap places! Sit in each other\'s seat.',
  'cockpit-docked': 'Docked at the space station. Hooray!',
  'cockpit-level-up': 'The next level is open!',
  'cockpit-party': 'Hooray! Every level done. Party time!',
  'firefly-start': 'Catch the fireflies!',
  'firefly-owl-awake': 'Shh! The owl is awake. Keep still!',
  'firefly-owl-asleep': 'The owl is asleep again.',
  'firefly-rain': 'It is starting to rain.',
  ...perColour('firefly-only', COLOURS.en.firefly, name => `Only catch the ${name} fireflies!`),
  'firefly-any': 'Any colour goes again.',
  'firefly-full': 'The jar is full! What a glow!',
  'voice-test': 'Hello! I am the narrator of the Machine Room.',
});

export const PHRASES: Record<Language, Record<string, string>> = { nl: nl(), en: en() };

export const isPhrase = (id: string): boolean => Object.hasOwn(PHRASES.nl, id);
export const phraseText = (language: Language, id: string): string | undefined => (Object.hasOwn(PHRASES[language], id) ? PHRASES[language][id] : undefined);

// Sentences with a player's name, which never go to the cloud.
export const pilotSentence = (language: Language, name: string) =>
  language === 'nl' ? `${name} bestuurt nu het ruimteschip.` : `${name} is now flying the spaceship.`;
export const wakeSentence = (language: Language, world: string) => (language === 'nl' ? `${world}, wakker worden!` : `${world}, wake up!`);
export const finaleSentence = (language: Language) => (language === 'nl' ? 'Alles klaar voor de start!' : 'All systems go!');
