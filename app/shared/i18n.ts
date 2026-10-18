// The words players see on the phones and the TV, in the family's language. One setting for the whole room
// (Session.language), chosen on the director's setup page. English is the reference: a message in another
// language that is missing falls back to it, and a test checks that every language has every message.
// Spoken sentences are in app/shared/phrases.ts. Words the family chose for a world (its name, its craft) are
// theirs and are shown as written.

// The games' names, the same in every world.
export const GAME_TITLES = {
  en: { cockpit: 'Cockpit', firefly: 'Firefly Jar', platformer: 'Platformer', 'jamback': 'Jamback', madscan: 'Madscan' },
  nl: { cockpit: 'Cockpit', firefly: 'Vuurvliegjespot', platformer: 'Platformspel', 'jamback': 'Jamback', madscan: 'Madscan' },
} as const;

export const LANGUAGES = ['en', 'nl'] as const;
export type Language = typeof LANGUAGES[number];
export const DEFAULT_LANGUAGE: Language = 'nl';
// How each language names itself, for the setup page.
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', nl: 'Nederlands' };

const en = {
  'link.connecting': 'Finding the Machine Room…',
  'link.lost': 'Lost the Machine Room. Trying again…',
  'room.name': 'Machine Room',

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
  'preflight.tv': '{world}, wake up!',
  'preflight.part.tv': 'Screen',
  'preflight.part.stream-deck': 'Stream Deck',
  'preflight.part.music-keyboard': 'Music keyboard',
  'preflight.part.pico-panel': 'Button panel',
  'preflight.part.phone': 'Phones',
  'preflight.part.laptop': 'Laptop',
  'preflight.part.controllers': 'Controllers',
  'preflight.part.speaker': 'Speaker',
  'preflight.part.finale': 'All systems go',

  'pilot.title': 'You fly!',
  'pilot.malfunction': 'Malfunction {level} of {max}',
  'pilot.fine': 'The engine is fine. Steer through the {rings}!',
  'pilot.loose': 'The {colour} part is loose. Tell them to press {colour} three times.',
  'pilot.worn': 'The {colour} part is worn out. Tell them to find something {colour} and show it to their camera.',
  'pilot.fetch': 'The {colour} part needs a swap. Tell them to find {object} and show it to their camera.',
  'pilot.pressure': 'The pressure is wrong. Watch the gauge and tell them: more, less, stop!',
  'pilot.better': '👍 Better!',
  'pilot.worse': '👎 Worse!',
  'pilot.tilt': '🛞 Steer by tilting',
  'pilot.tiltStop': 'Stop tilting',
  'pilot.tiltLevel': 'Level here',
  'pilot.toot': '📯 Toot',
  'pilot.best': 'best {best}',

  'repair.title': 'You fix the engine!',
  'repair.hint': 'Listen to the {pilot}. Press, turn or show a part.',
  'repair.tighten': 'Tighten {colour}',
  'repair.dial': 'Pressure dial',
  'repair.fitPart': '📷 Fit a new part',
  'repair.showObject': '🔍 Show an object',
  'repair.needsSecure': 'The camera needs the secure address',
  'repair.needsSecureAt': 'The camera needs the secure address: {url}',
  'repair.needsCertificate': 'The camera needs the secure address. Ask a grown-up to set up the certificate.',

  'camera.failed': 'The camera did not open. A grown-up can allow it in the browser settings.',
  'camera.looksLike': 'That looks {colour}… hold it still',
  'camera.hold': 'Hold the new part in the square',
  'camera.back': 'Back',
  'object.loading': 'Getting the camera ready…',
  'object.looksLike': 'That looks like {object}… hold it still',
  'object.hold': 'Hold the object in front of the camera',
  'object.sees': 'The camera sees: {label}',
  'scan.colour.title': 'Looking for a colour',
  'scan.object.title': 'Looking for an object',
  'scan.object.list': 'It can be one of these:',
  'jamback.title': 'Jamback',
  'jamback.waiting': 'The song starts when the round starts.',
  'jamback.showColour': 'Show a colour',
  'jamback.colourHint': 'Hold something red, yellow, green or blue in the square',
  'jamback.lineUp': 'Line things up (Thing {slot})',
  'jamback.letGo': 'Let my row go',
  'madscan.title': 'Madscan',
  'madscan.sitter': 'You are the sitter. Watch the TV: only you can see the eggs. Shout the way!',
  'madscan.searcher': 'You are the searcher. Point the camera around the house and listen to the sitter.',
  'madscan.waiting': 'The hunt starts when the round starts.',
  'madscan.cameraOn': 'Turn on my camera',
  'madscan.cameraOff': 'Turn off my camera',
  'madscan.onAir': 'The TV can see this',
  'madscan.connecting': 'Connecting to the TV…',
  'madscan.failed': 'The camera could not reach the TV. Try again.',
  'madscan.noCamera': 'The camera did not start.',
  'madscan.grab': 'Grab!',
  'madscan.found': 'Got it!',
  'madscan.nothing': 'Nothing there. Ask the sitter.',
  'madscan.count': '{found} of {total} eggs found',
  'row.title': 'Line things up',
  'row.how': 'Put things in a line in front of the camera. They play from left to right; leave a gap for a rest.',
  'row.sees': 'What the camera sees, left to right',
  'row.hold': 'Hold still…',
  'row.playing': 'Playing! Move things around to change it.',
  'row.empty': 'Nothing in the line yet',
  'repair.mission.none': 'No job right now. Wait for the pilot to say something.',
  'repair.mission.crashed': 'Crash! An asteroid hit the craft. The flight is over.',
  'pilot.crashed': 'Crash! An asteroid hit the craft. The flight is over.',
  'repair.mission.loose': 'Job: something is loose. Tighten a part.',
  'repair.mission.worn': 'Job: a part is worn out. Fit a new part: show the camera a colour.',
  'repair.mission.fetch': 'Job: a part needs swapping. Show the camera an object.',
  'repair.mission.pressure': 'Job: the pressure is off. Turn the dial or tilt the phone.',
  'repair.tilt': '📱 Tilt to set the pressure',
  'repair.tiltStop': 'Stop tilting',
  'repair.tiltHint': 'Tilt the phone forwards for more, back for less.',
  'repair.result.fixed': 'Fixed! 🎉',
  'repair.result.progress': 'Good, one turn done. Keep going.',
  'repair.result.nothing': 'That did nothing. Ask the pilot.',
  'mission.title': 'MISSION',
  'mission.loose': 'Tighten the {colour} part: {turns} to go',
  'mission.worn': 'Replace the {colour} part: find something {colour}',
  'mission.fetch': 'Swap the {colour} part: find {object}',
  'mission.pressure': 'Tune the pressure of the {colour} part: get the dial into the green',
  'mission.none': 'Engine running smoothly. Fly on!',
  'tv.cockpit.goal': 'Two players, two jobs. The pilot flies through the golden rings and dodges the asteroids. When the engine breaks, the other player goes to the back with a phone and fixes it, while the pilot reads the mission off the screen. Be quick: the longer it stays broken, the harder the craft shakes.',
  'tv.firefly.goal': 'Swing a controller like a net to catch the fireflies, and fill the jar together. When the owl wakes up, keep still!',
  'tv.platformer.goal': 'Run and jump across the platforms, collect the diamonds and reach the flag. Everyone has to get there, so wait for each other!',
  'pilot.goal': 'You fly the craft. When something breaks, read the mission off the TV and tell the repairer what to do.',
  'repair.goal': 'You fix the engine. Listen to the pilot, then press, turn or show a part when something breaks.',
  'tv.cockpit.swap': 'Swap places! The pilot and the repairer change seats.',
  'tv.cockpit.crashed': 'Crashed!',
  'tv.cockpit.crashedMessage': 'An asteroid ended the flight after {rings} rings. The best is {best}.',
  'tv.title.madscan': 'Madscan',
  'tv.madscan.goal': 'The searcher walks the house with the phone\'s camera. Only the TV can see the eggs, so the sitter shouts the way: left, right, closer! When an egg is in the middle of the picture, the searcher grabs it.',
  'tv.madscan.noEggs': 'No eggs are hidden yet. A parent places them on the cards from the director.',
  'tv.madscan.waitingCamera': 'Waiting for the searcher\'s camera…',
  'tv.madscan.live': 'LIVE',
  'tv.madscan.find': 'Find',
  'tv.madscan.won': 'All the eggs found!',
  'tv.madscan.wonMessage': '{found} eggs in {seconds} seconds.',
  'tv.madscan.timeUp': 'Time is up!',
  'tv.madscan.timeUpMessage': '{found} of {total} eggs found.',
  'tv.madscan.nothing': 'Nothing there!',
  'tv.madscan.gotEgg': 'Found {egg}!',
  'tv.madscan.pressStart': 'Press Enter or ▶ to start the hunt.',
  'tv.madscan.searcher': 'Searcher: {seat}',
  'tv.madscan.swap': 'Swap places! The searcher and the sitter change.',
  'egg.golden': 'the golden egg', 'egg.striped': 'the striped egg', 'egg.spotted': 'the spotted egg',
  'egg.starry': 'the starry egg', 'egg.rainbow': 'the rainbow egg', 'egg.silver': 'the silver egg',

  'colour.red': 'red',
  'colour.yellow': 'yellow',
  'colour.green': 'green',
  'colour.blue': 'blue',
  'object.cup': 'a cup', 'object.bottle': 'a bottle', 'object.book': 'a book', 'object.teddy-bear': 'a teddy bear', 'object.banana': 'a banana',
  'object.apple': 'an apple', 'object.spoon': 'a spoon', 'object.bowl': 'a bowl', 'object.backpack': 'a backpack', 'object.clock': 'a clock',

  'tv.title.firefly': 'Firefly Jar',
  'tv.title.cockpit': 'Cockpit',
  'tv.title.platformer': 'Platformer',
  'tv.title.jamback': 'Jamback',
  'tv.jamback.goal': 'Make a song together. Switch on the band one by one, and show the phone something red, yellow, green or blue to change the song.',
  'tv.jamback.colour.red': 'Fast and loud',
  'tv.jamback.colour.yellow': 'Bright and bouncy',
  'tv.jamback.colour.green': 'Woody and swinging',
  'tv.jamback.colour.blue': 'Slow and dreamy',
  'tv.jamback.part.verse': 'Verse',
  'tv.jamback.part.chorus': 'Chorus',
  'tv.jamback.part.break': 'Break',
  'tv.jamback.slot.beat': 'Beat',
  'tv.jamback.slot.bass': 'Bass',
  'tv.jamback.slot.chords': 'Chords',
  'tv.jamback.slot.tune': 'Tune',
  'tv.jamback.slot.thing': 'Thing',
  'tv.waiting.pressStart': 'Press ✕ to blast off.',
  'tv.firefly.won': 'The jar is full!',
  'tv.firefly.wonMessage': '{goal} fireflies light up the garden.',
  'tv.firefly.shh': 'Shh…',
  'tv.firefly.only': 'only',
  'tv.cockpit.won': 'Docked!',
  'tv.cockpit.wonMessage': '{rings} rings gathered. The best is {best}.',
  'tv.cockpit.newBest': '{rings} rings: a new best!',
  'tv.cockpit.pilot': 'Pilot: {name}',
  'tv.cockpit.toot': 'TOOT!',
  'tv.connect': 'Connect PS5 controllers',

  'tv.platformer.waiting': 'Waiting for the director',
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

  'welcome.title': 'Welcome to the Machine Room',
  'welcome.titleNamed': 'Welcome to {room}',
  'welcome.scan': 'To set it up, scan this with a phone, or open the address on a laptop on the same Wi-Fi.',
  'welcome.after': 'The games appear here once setting up is done.',
};

export type MessageKey = keyof typeof en;
type Messages = Record<MessageKey, string>;

const nl: Messages = {
  'link.connecting': 'De machinekamer zoeken…',
  'link.lost': 'De machinekamer kwijt. We proberen het opnieuw…',
  'room.name': 'Machinekamer',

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
  'preflight.tv': '{world}, wakker worden!',
  'preflight.part.tv': 'Scherm',
  'preflight.part.stream-deck': 'Stream Deck',
  'preflight.part.music-keyboard': 'Keyboard',
  'preflight.part.pico-panel': 'Knoppenpaneel',
  'preflight.part.phone': 'Telefoons',
  'preflight.part.laptop': 'Laptop',
  'preflight.part.controllers': 'Controllers',
  'preflight.part.speaker': 'Speaker',
  'preflight.part.finale': 'Alles klaar',

  'pilot.title': 'Jij vliegt!',
  'pilot.malfunction': 'Storing {level} van {max}',
  'pilot.fine': 'De motor is in orde. Vlieg door de {rings}!',
  'pilot.loose': 'Het {colour} onderdeel zit los. Zeg dat ze drie keer op {colour} moeten drukken.',
  'pilot.fetch': 'Het {colour} onderdeel moet vervangen worden. Zeg dat ze {object} moeten zoeken en aan hun camera moeten laten zien.',
  'pilot.worn': 'Het {colour} onderdeel is versleten. Zeg dat ze iets {colour}s moeten zoeken en aan hun camera moeten laten zien.',
  'pilot.pressure': 'De druk klopt niet. Kijk naar de meter en zeg: meer, minder, stop!',
  'pilot.better': '👍 Beter!',
  'pilot.worse': '👎 Slechter!',
  'pilot.tilt': '🛞 Sturen door te kantelen',
  'pilot.tiltStop': 'Stop met kantelen',
  'pilot.tiltLevel': 'Hier recht',
  'pilot.toot': '📯 Toet',
  'pilot.best': 'record {best}',

  'repair.title': 'Jij repareert de motor!',
  'repair.hint': 'Luister naar de {pilot}. Druk, draai of laat een onderdeel zien.',
  'repair.tighten': '{colour} vastdraaien',
  'repair.dial': 'Drukknop',
  'repair.fitPart': '📷 Nieuw onderdeel plaatsen',
  'repair.showObject': '🔍 Laat een voorwerp zien',
  'repair.needsSecure': 'De camera werkt alleen op het beveiligde adres',
  'repair.needsSecureAt': 'De camera werkt alleen op het beveiligde adres: {url}',
  'repair.needsCertificate': 'De camera werkt alleen op het beveiligde adres. Vraag een volwassene het certificaat in te stellen.',

  'camera.failed': 'De camera ging niet open. Een volwassene kan dat toestaan in de instellingen van de browser.',
  'camera.looksLike': 'Dat lijkt {colour}… houd het stil',
  'camera.hold': 'Houd het nieuwe onderdeel in het vierkant',
  'camera.back': 'Terug',
  'object.loading': 'De camera wordt klaargemaakt…',
  'object.looksLike': 'Dat lijkt op {object}… houd het stil',
  'object.hold': 'Houd het voorwerp voor de camera',
  'object.sees': 'De camera ziet: {label}',
  'scan.colour.title': 'We zoeken een kleur',
  'scan.object.title': 'We zoeken een voorwerp',
  'scan.object.list': 'Het kan een van deze zijn:',
  'jamback.title': 'Jamback',
  'jamback.waiting': 'Het liedje begint als de ronde begint.',
  'jamback.showColour': 'Laat een kleur zien',
  'jamback.colourHint': 'Houd iets roods, geels, groens of blauws in het vierkant',
  'jamback.lineUp': 'Zet dingen op een rij (Ding {slot})',
  'jamback.letGo': 'Mijn rij stoppen',
  'madscan.title': 'Madscan',
  'madscan.sitter': 'Jij bent de zitter. Kijk naar de tv: alleen jij ziet de eieren. Roep de weg!',
  'madscan.searcher': 'Jij bent de zoeker. Richt de camera door het huis en luister naar de zitter.',
  'madscan.waiting': 'De jacht begint als de ronde begint.',
  'madscan.cameraOn': 'Zet mijn camera aan',
  'madscan.cameraOff': 'Zet mijn camera uit',
  'madscan.onAir': 'De tv kan dit zien',
  'madscan.connecting': 'Verbinden met de tv…',
  'madscan.failed': 'De camera kon de tv niet bereiken. Probeer het opnieuw.',
  'madscan.noCamera': 'De camera startte niet.',
  'madscan.grab': 'Pak!',
  'madscan.found': 'Hebbes!',
  'madscan.nothing': 'Daar is niets. Vraag het de zitter.',
  'madscan.count': '{found} van {total} eieren gevonden',
  'row.title': 'Zet dingen op een rij',
  'row.how': 'Zet dingen op een rij voor de camera. Ze spelen van links naar rechts; laat een gat voor een rust.',
  'row.sees': 'Wat de camera ziet, van links naar rechts',
  'row.hold': 'Even stilhouden…',
  'row.playing': 'Hij speelt! Schuif dingen om om het te veranderen.',
  'row.empty': 'Nog niets op de rij',
  'repair.mission.none': 'Geen klus op dit moment. Wacht tot de piloot iets zegt.',
  'repair.mission.crashed': 'Boem! Een asteroïde raakte het ruimteschip. De vlucht is voorbij.',
  'pilot.crashed': 'Boem! Een asteroïde raakte het ruimteschip. De vlucht is voorbij.',
  'repair.mission.loose': 'Klus: iets zit los. Draai een onderdeel vast.',
  'repair.mission.worn': 'Klus: een onderdeel is versleten. Plaats een nieuw onderdeel: laat de camera een kleur zien.',
  'repair.mission.fetch': 'Klus: een onderdeel moet gewisseld worden. Laat de camera een voorwerp zien.',
  'repair.mission.pressure': 'Klus: de druk klopt niet. Draai aan de knop of kantel de telefoon.',
  'repair.tilt': '📱 Kantel om de druk in te stellen',
  'repair.tiltStop': 'Stop met kantelen',
  'repair.tiltHint': 'Kantel de telefoon naar voren voor meer, naar achteren voor minder.',
  'repair.result.fixed': 'Gerepareerd! 🎉',
  'repair.result.progress': 'Goed, een slag gedaan. Ga door.',
  'repair.result.nothing': 'Dat deed niets. Vraag het aan de piloot.',
  'mission.title': 'MISSIE',
  'mission.loose': 'Vastdraaien: {colour}, nog {turns}',
  'mission.worn': 'Vervangen: {colour}. Zoek iets {colour}s',
  'mission.fetch': 'Wisselen: {colour}. Zoek {object}',
  'mission.pressure': 'Druk afstellen: {colour}. Draai naar het groen',
  'mission.none': 'De motor draait goed. Vlieg door!',
  'tv.cockpit.goal': 'Twee spelers, twee klussen. De piloot vliegt door de gouden ringen en ontwijkt de asteroïden. Als de motor kapotgaat, gaat de ander met een telefoon naar achteren om hem te repareren, terwijl de piloot de missie van het scherm voorleest. Wees snel: hoe langer hij kapot blijft, hoe harder het ruimteschip schudt.',
  'tv.firefly.goal': 'Zwaai met een controller als een net om de vuurvliegjes te vangen en vul samen de pot. Als de uil wakker wordt: stilstaan!',
  'tv.platformer.goal': 'Ren en spring over de platforms, pak de diamanten en bereik de vlag. Iedereen moet er komen, dus wacht op elkaar!',
  'pilot.goal': 'Jij vliegt het ruimteschip. Als er iets kapotgaat, lees je de missie van de tv voor en zeg je de monteur wat die moet doen.',
  'repair.goal': 'Jij repareert de motor. Luister naar de piloot en druk, draai of laat een onderdeel zien als er iets kapotgaat.',
  'tv.cockpit.swap': 'Wisselen! De piloot en de monteur gaan op elkaars plek zitten.',
  'tv.cockpit.crashed': 'Neergestort!',
  'tv.cockpit.crashedMessage': 'Een asteroïde maakte een eind aan de vlucht na {rings} ringen. Het record is {best}.',
  'tv.title.madscan': 'Madscan',
  'tv.madscan.goal': 'De zoeker loopt met de camera van de telefoon door het huis. Alleen de tv ziet de eieren, dus de zitter roept de weg: links, rechts, dichterbij! Staat een ei midden in beeld, dan pakt de zoeker het.',
  'tv.madscan.noEggs': 'Er zijn nog geen eieren verstopt. Een ouder legt ze op de kaarten vanuit de regie.',
  'tv.madscan.waitingCamera': 'Wachten op de camera van de zoeker…',
  'tv.madscan.live': 'LIVE',
  'tv.madscan.find': 'Zoek',
  'tv.madscan.won': 'Alle eieren gevonden!',
  'tv.madscan.wonMessage': '{found} eieren in {seconds} seconden.',
  'tv.madscan.timeUp': 'De tijd is om!',
  'tv.madscan.timeUpMessage': '{found} van {total} eieren gevonden.',
  'tv.madscan.nothing': 'Daar is niets!',
  'tv.madscan.gotEgg': 'Gevonden: {egg}!',
  'tv.madscan.pressStart': 'Druk op Enter of ▶ om de jacht te beginnen.',
  'tv.madscan.searcher': 'Zoeker: {seat}',
  'tv.madscan.swap': 'Wissel van plek! De zoeker en de zitter ruilen.',
  'egg.golden': 'het gouden ei', 'egg.striped': 'het gestreepte ei', 'egg.spotted': 'het gestippelde ei',
  'egg.starry': 'het sterrenei', 'egg.rainbow': 'het regenboogei', 'egg.silver': 'het zilveren ei',

  'colour.red': 'rood',
  'colour.yellow': 'geel',
  'colour.green': 'groen',
  'colour.blue': 'blauw',
  'object.cup': 'een kop', 'object.bottle': 'een fles', 'object.book': 'een boek', 'object.teddy-bear': 'een knuffelbeer', 'object.banana': 'een banaan',
  'object.apple': 'een appel', 'object.spoon': 'een lepel', 'object.bowl': 'een kom', 'object.backpack': 'een rugzak', 'object.clock': 'een klok',

  'tv.title.firefly': 'Vuurvliegjespot',
  'tv.title.cockpit': 'Cockpit',
  'tv.title.jamback': 'Jamback',
  'tv.jamback.goal': 'Maak samen een liedje. Zet de band één voor één aan, en laat de telefoon iets roods, geels, groens of blauws zien om het liedje te veranderen.',
  'tv.jamback.colour.red': 'Snel en hard',
  'tv.jamback.colour.yellow': 'Vrolijk en stuiterend',
  'tv.jamback.colour.green': 'Houterig en swingend',
  'tv.jamback.colour.blue': 'Langzaam en dromerig',
  'tv.jamback.part.verse': 'Couplet',
  'tv.jamback.part.chorus': 'Refrein',
  'tv.jamback.part.break': 'Break',
  'tv.jamback.slot.beat': 'Ritme',
  'tv.jamback.slot.bass': 'Bas',
  'tv.jamback.slot.chords': 'Akkoorden',
  'tv.jamback.slot.tune': 'Melodie',
  'tv.jamback.slot.thing': 'Ding',
  'tv.title.platformer': 'Platformspel',
  'tv.waiting.pressStart': 'Druk op ✕ om te lanceren.',
  'tv.firefly.won': 'De pot is vol!',
  'tv.firefly.wonMessage': '{goal} vuurvliegjes verlichten de tuin.',
  'tv.firefly.shh': 'Sst…',
  'tv.firefly.only': 'alleen',
  'tv.cockpit.won': 'Aangemeerd!',
  'tv.cockpit.wonMessage': '{rings} ringen verzameld. Het record is {best}.',
  'tv.cockpit.newBest': '{rings} ringen: een nieuw record!',
  'tv.cockpit.pilot': 'Piloot: {name}',
  'tv.cockpit.toot': 'TOET!',
  'tv.connect': 'PS5-controllers koppelen',

  'tv.platformer.waiting': 'Wachten op de regisseur',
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

  'welcome.title': 'Welkom in de machinekamer',
  'welcome.titleNamed': 'Welkom in {room}',
  'welcome.scan': 'Scan dit met een telefoon om alles in te stellen, of open het adres op een laptop op hetzelfde wifi.',
  'welcome.after': 'De spellen verschijnen hier zodra alles is ingesteld.',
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

// The room as the family's title screens call it, after the players: "Max & Finn's Machine Room" in English, "Max &
// Finns machinekamer" in Dutch. Without names it is the Machine Room, or the machinekamer. Names stay on screen and
// on the Pi; nothing here is sent anywhere.
export function roomName(names: readonly string[], language: Language = current): string {
  const named = names.map(name => name.trim()).filter(Boolean);
  if (!named.length) return translate(language, 'room.name');
  const together = named.length === 1 ? named[0] : `${named.slice(0, -1).join(', ')} & ${named.at(-1)}`;
  return language === 'nl' ? `${dutchPossessive(together)} machinekamer` : `${englishPossessive(together)} Machine Room`;
}

// The room's name from the people list: only those the family put in the title.
export const roomOf = (people: readonly { name: string; title: 'in-title' | 'not-in-title' }[], language: Language = current): string =>
  roomName(people.filter(person => person.title === 'in-title').map(person => person.name), language);

const englishPossessive = (name: string) => (/s$/i.test(name) ? `${name}’` : `${name}’s`);
// Dutch: an apostrophe alone after a hissing sound (Max', Thomas'), an apostrophe and s after a long vowel (Anna's,
// Timo's), and a plain s otherwise (Finns, Sannes).
function dutchPossessive(name: string): string {
  if (/(s|x|z|sch|ce)$/i.test(name)) return `${name}’`;
  if (/[^aeiou][aiouy]$/i.test(name)) return `${name}’s`;
  return `${name}s`;
}

// A colour's name in the current language, for sentences on screen.
// An object's name with its article, in the current language, for sentences on screen.
export const objectName = (object: string): string => (`object.${object}` in en ? t(`object.${object}` as MessageKey) : object);

export const colourName = (colour: string): string => (`colour.${colour}` in en ? t(`colour.${colour}` as MessageKey) : colour);
