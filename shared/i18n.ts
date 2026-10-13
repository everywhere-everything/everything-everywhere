// The words players see on the phones and the TV, in the family's language. One setting for the whole room
// (Session.language), chosen on the director's setup page. English is the reference: a message in another
// language that is missing falls back to it, and a test checks that every language has every message.
// Spoken sentences are in shared/phrases.ts. Words the family chose for a world (its name, its craft) are
// theirs and are shown as written.

export const LANGUAGES = ['en', 'nl'] as const;
export type Language = typeof LANGUAGES[number];
export const DEFAULT_LANGUAGE: Language = 'nl';
// How each language names itself, for the setup page.
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', nl: 'Nederlands' };

const en = {
  'link.connecting': 'Finding the Machine Room…',
  'link.lost': 'Lost the Machine Room. Trying again…',

  'seat.which': 'Which seat are you in?',
  'seat.left': '◀ Left seat',
  'seat.right': 'Right seat ▶',
  'seat.leftShort': 'Left seat',
  'seat.rightShort': 'Right seat',
  'seat.change': 'change seat',
  'phone.waiting': 'Waiting for the {title} game…',

  'preflight.label': 'Preflight',
  'preflight.finale': 'All systems go!',
  'preflight.sparkCaught': 'Spark caught!',
  'preflight.onItsWay': 'The spark is on its way…',
  'preflight.tv': '{world}, wake up!',
  'preflight.part.tv': 'Screen',
  'preflight.part.stream-deck': 'Stream Deck',
  'preflight.part.pico-panel': 'Button panel',
  'preflight.part.phone': 'Phones',
  'preflight.part.controllers': 'Controllers',
  'preflight.part.speaker': 'Speaker',
  'preflight.part.finale': 'All systems go',

  'pilot.title': 'You fly!',
  'pilot.malfunction': 'Malfunction {level} of {max}',
  'pilot.fine': 'The engine is fine. Steer through the {rings}!',
  'pilot.loose': 'The {colour} part is loose. Tell them to press {colour} three times.',
  'pilot.worn': 'The {colour} part is worn out. Tell them to find something {colour} and show it to their camera.',
  'pilot.pressure': 'The pressure is wrong. Watch the gauge and tell them: more, less, stop!',
  'pilot.better': '👍 Better!',
  'pilot.worse': '👎 Worse!',
  'pilot.tilt': '🛞 Steer by tilting',
  'pilot.tiltStop': 'Stop tilting',
  'pilot.tiltLevel': 'Level here',
  'pilot.toot': '📯 Toot',

  'repair.title': 'You fix the engine!',
  'repair.hint': 'Listen to the {pilot}. Press, turn or show a part.',
  'repair.tighten': 'Tighten {colour}',
  'repair.dial': 'Pressure dial',
  'repair.fitPart': '📷 Fit a new part',
  'repair.needsSecure': 'The camera needs the secure address',
  'repair.needsSecureAt': 'The camera needs the secure address: {url}',
  'repair.needsCertificate': 'The camera needs the secure address. Ask a grown-up to set up the certificate.',

  'camera.failed': 'The camera did not open. A grown-up can allow it in the browser settings.',
  'camera.looksLike': 'That looks {colour}… hold it still',
  'camera.hold': 'Hold the new part in the square',
  'camera.back': 'Back',

  'colour.red': 'red',
  'colour.yellow': 'yellow',
  'colour.green': 'green',
  'colour.blue': 'blue',

  'tv.title.firefly': 'Firefly Jar',
  'tv.title.cockpit': 'Cockpit',
  'tv.waiting.directorStarts': 'The director starts the game at\n{url}\nor press Options or Enter.',
  'tv.waiting.pressOptions': 'Press Options or Enter to blast off.',
  'tv.waiting.phones': 'Phones: {url}\n',
  'tv.waiting.director': 'Director: {url}\n',
  'tv.firefly.won': 'The jar is full!',
  'tv.firefly.wonMessage': '{goal} fireflies light up the garden.',
  'tv.firefly.shh': 'Shh…',
  'tv.firefly.only': 'only',
  'tv.cockpit.won': 'Docked!',
  'tv.cockpit.wonMessage': 'Through all {goal} rings to the space station, engine and all.',
  'tv.cockpit.pilot': 'Pilot: {name}',
  'tv.cockpit.toot': 'TOOT!',
  'tv.connect': 'Connect PS5 controllers',

  'tv.platformer.waiting': 'Waiting for the director',
  'tv.platformer.openOn': 'On a laptop, open\n{url}\nor press ✕ to play.',
  'tv.platformer.pressX': 'Press ✕ to play.',
  'tv.platformer.ready': 'Ready when you are.',
  'tv.platformer.blur': 'The window lost focus. Come back when you’re ready.',
  'tv.platformer.away': 'The adventure waited while you were away.',
  'tv.platformer.disconnected': 'A controller disconnected. Reconnect it, or continue with the keyboard.',
  'tv.platformer.pause': 'Pause',
  'tv.platformer.resume': 'Resume',
  'tv.platformer.playAgain': 'Play again',
  'tv.platformer.continue': 'Continue',

  'hearing.listening': '🎤 Listening…',
  'hearing.heard': 'I heard: “{text}”',
  'hearing.nothing': 'I heard nothing.',
};

export type MessageKey = keyof typeof en;
type Messages = Record<MessageKey, string>;

const nl: Messages = {
  'link.connecting': 'De Machine Room zoeken…',
  'link.lost': 'De Machine Room kwijt. We proberen het opnieuw…',

  'seat.which': 'In welke stoel zit jij?',
  'seat.left': '◀ Linkerstoel',
  'seat.right': 'Rechterstoel ▶',
  'seat.leftShort': 'Linkerstoel',
  'seat.rightShort': 'Rechterstoel',
  'seat.change': 'andere stoel',
  'phone.waiting': 'Wachten op het spel {title}…',

  'preflight.label': 'Controle voor de start',
  'preflight.finale': 'Alles klaar voor de start!',
  'preflight.sparkCaught': 'Vonk gevangen!',
  'preflight.onItsWay': 'De vonk is onderweg…',
  'preflight.tv': '{world}, wakker worden!',
  'preflight.part.tv': 'Scherm',
  'preflight.part.stream-deck': 'Stream Deck',
  'preflight.part.pico-panel': 'Knoppenpaneel',
  'preflight.part.phone': 'Telefoons',
  'preflight.part.controllers': 'Controllers',
  'preflight.part.speaker': 'Speaker',
  'preflight.part.finale': 'Alles klaar',

  'pilot.title': 'Jij vliegt!',
  'pilot.malfunction': 'Storing {level} van {max}',
  'pilot.fine': 'De motor is in orde. Vlieg door de {rings}!',
  'pilot.loose': 'Het {colour} onderdeel zit los. Zeg dat ze drie keer op {colour} moeten drukken.',
  'pilot.worn': 'Het {colour} onderdeel is versleten. Zeg dat ze iets {colour}s moeten zoeken en aan hun camera moeten laten zien.',
  'pilot.pressure': 'De druk klopt niet. Kijk naar de meter en zeg: meer, minder, stop!',
  'pilot.better': '👍 Beter!',
  'pilot.worse': '👎 Slechter!',
  'pilot.tilt': '🛞 Sturen door te kantelen',
  'pilot.tiltStop': 'Stop met kantelen',
  'pilot.tiltLevel': 'Hier recht',
  'pilot.toot': '📯 Toet',

  'repair.title': 'Jij repareert de motor!',
  'repair.hint': 'Luister naar de {pilot}. Druk, draai of laat een onderdeel zien.',
  'repair.tighten': '{colour} vastdraaien',
  'repair.dial': 'Drukknop',
  'repair.fitPart': '📷 Nieuw onderdeel plaatsen',
  'repair.needsSecure': 'De camera werkt alleen op het beveiligde adres',
  'repair.needsSecureAt': 'De camera werkt alleen op het beveiligde adres: {url}',
  'repair.needsCertificate': 'De camera werkt alleen op het beveiligde adres. Vraag een volwassene het certificaat in te stellen.',

  'camera.failed': 'De camera ging niet open. Een volwassene kan dat toestaan in de instellingen van de browser.',
  'camera.looksLike': 'Dat lijkt {colour}… houd het stil',
  'camera.hold': 'Houd het nieuwe onderdeel in het vierkant',
  'camera.back': 'Terug',

  'colour.red': 'rood',
  'colour.yellow': 'geel',
  'colour.green': 'groen',
  'colour.blue': 'blauw',

  'tv.title.firefly': 'Vuurvliegjespot',
  'tv.title.cockpit': 'Cockpit',
  'tv.waiting.directorStarts': 'De regisseur start het spel op\n{url}\nof druk op Options of Enter.',
  'tv.waiting.pressOptions': 'Druk op Options of Enter om te lanceren.',
  'tv.waiting.phones': 'Telefoons: {url}\n',
  'tv.waiting.director': 'Regisseur: {url}\n',
  'tv.firefly.won': 'De pot is vol!',
  'tv.firefly.wonMessage': '{goal} vuurvliegjes verlichten de tuin.',
  'tv.firefly.shh': 'Sst…',
  'tv.firefly.only': 'alleen',
  'tv.cockpit.won': 'Aangemeerd!',
  'tv.cockpit.wonMessage': 'Door alle {goal} ringen naar het ruimtestation, met motor en al.',
  'tv.cockpit.pilot': 'Piloot: {name}',
  'tv.cockpit.toot': 'TOET!',
  'tv.connect': 'PS5-controllers koppelen',

  'tv.platformer.waiting': 'Wachten op de regisseur',
  'tv.platformer.openOn': 'Open op een laptop\n{url}\nof druk op ✕ om te spelen.',
  'tv.platformer.pressX': 'Druk op ✕ om te spelen.',
  'tv.platformer.ready': 'Klaar als jij het bent.',
  'tv.platformer.blur': 'Het venster was niet meer actief. Kom terug als je klaar bent.',
  'tv.platformer.away': 'Het avontuur wachtte terwijl je weg was.',
  'tv.platformer.disconnected': 'Een controller is losgeraakt. Sluit hem weer aan, of ga verder met het toetsenbord.',
  'tv.platformer.pause': 'Pauze',
  'tv.platformer.resume': 'Verder',
  'tv.platformer.playAgain': 'Opnieuw spelen',
  'tv.platformer.continue': 'Doorgaan',

  'hearing.listening': '🎤 Ik luister…',
  'hearing.heard': 'Ik hoorde: “{text}”',
  'hearing.nothing': 'Ik hoorde niets.',
};

export const MESSAGES: Record<Language, Messages> = { en, nl };

export type Params = Record<string, string | number>;

export function translate(language: Language, key: MessageKey, params: Params = {}): string {
  const template = MESSAGES[language]?.[key] ?? en[key];
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

export const isLanguage = (value: unknown): value is Language => LANGUAGES.includes(value as Language);

// For the TV games, which are plain scripts: the language is set whenever the session arrives.
let current: Language = DEFAULT_LANGUAGE;
export const setLanguage = (language: Language): void => { current = language; };
export const getLanguage = (): Language => current;
export const t = (key: MessageKey, params?: Params): string => translate(current, key, params);

// A colour's name in the current language, for sentences on screen.
export const colourName = (colour: string): string => (`colour.${colour}` in en ? t(`colour.${colour}` as MessageKey) : colour);
