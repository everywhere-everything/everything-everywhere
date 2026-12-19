# Voice

Status: **decided for the prototype** (decision 52). Dutch or English, one language for the whole room (decision 69), chosen on the setup page; Dutch is the default. The first version is a **TV narrator**; speech recognition is wired up as a microphone check and does nothing else yet.

## Narrator

The TV games say what happens: the cockpit's countdown, each fault ("Het rode onderdeel zit los!"), wrong repairs (once per few seconds), fixes, a new pilot by name, docking; Firefly Jar's start, the owl, the rain, the colour challenge and the full jar. The sentences are in [`app/shared/phrases.ts`](../app/shared/phrases.ts).

| Voice | Where | Used for |
| --- | --- | --- |
| ElevenLabs | Cloud | The fixed sentences in `app/shared/phrases.ts` (made once and cached in the Pi's data folder, so after the first time they work offline and cost nothing), and the [storyteller](gamekeeper.md)'s own lines (decision 58). Never a line with a player's name, nothing a child said |
| Piper (`nl_NL-alex-medium` for Dutch, `en_GB-alba-medium` for English) | On the Pi | Everything else (sentences with a player's name), and every sentence when ElevenLabs is off, not set up or failing |

The **Voice** panel on the director's setup page turns the narrator on or off, picks the voice, plays a test sentence on the laptop, and shows whether Piper, ElevenLabs and speech recognition are ready. M on the TV mutes sound and narrator together. At start-up the server makes every fixed sentence ahead of time (ElevenLabs first, then Piper), so narration plays straight away.

Sentences with names are made into a temporary file, read and deleted, so spoken names are not cached. (The names themselves are kept in the Pi's database since decision 54.)

### ElevenLabs set-up

1. In ElevenLabs, pick a voice that speaks Dutch well and copy its voice ID; create an API key (a key limited to text to speech is enough).
2. In the director, open **Setup** (`/director/setup`), paste the key and voice ID under "ElevenLabs voice" and save. The key goes to the Pi's database and is never shown again (only its last four characters); leave the key field empty later to change only the voice. Saving makes every fixed sentence in the new voice straight away.

The cache is per voice and model, so a new voice ID gets new recordings; old ones stay in `~/machine-room/data/voice/elevenlabs/` until deleted. Agents must not ask for or handle the key.

## Speech recognition (push-to-talk)

Hold a DualSense's **mute button** at the TV (or V on a keyboard) and speak; let go to finish. The mute light glows while listening. The TV records from the controller's own microphone (the input named "DualSense"/"Wireless Controller"; otherwise the default microphone), at most 14 seconds, and posts it to the Pi. whisper.cpp (`ggml-base-q5_1`, told the room's language) turns it into text. The text shows on the TV ("Ik hoorde: …") and in the Voice panel on the setup page for a minute, and is then forgotten.

Privacy: the recording exists in the TV page's memory and, while whisper reads it, in a temporary file in the container's memory-only `/tmp`. Neither the audio nor the text is stored, logged or sent anywhere else (AGENTS.md rule 7). The kiosk is allowed the microphone by Chromium policy (`AudioCaptureAllowedUrls`, written by `--setup`).

Recognised speech does not control anything yet. Next steps the user can choose: a voice menu ("start", "volgende spel", "muziek aan"), or words as game input.

## Language

The Voice panel's language choice (`Session.language`) picks the sentences in `app/shared/phrases.ts`, the Piper voice, the language whisper listens for, and the language the storyteller and art director are told to write in. ElevenLabs caches each sentence by its text, so English sentences are made once on the first use (or when the key is saved). The one ElevenLabs voice ID covers both languages only if that voice speaks English well with the multilingual model; otherwise choose Piper for English until a second voice ID is added. Not yet tested on the Pi: the English voice, English recognition, the image size (about 65 MB more).

## Code

- Server: `app/server/src/speech.ts` (ElevenLabs, Piper, cache), `app/server/src/listen.ts` (whisper.cpp), routes `GET /voice/phrase/<id>`, `GET /voice/say?text=` (Piper only, 120 characters), `POST /voice/listen` (same-origin only, WAV up to 15 s).
- TV: `app/shared/narrator.ts`, `app/shared/push-to-talk.ts`, `app/shared/caption.ts`, `app/shared/wav.ts`.
- Image: Piper 2023.11.14-2 for linux-aarch64 and whisper.cpp v1.9.4 built for the Pi 5's Cortex-A76 (`armv8.2-a+dotprod+fp16`, not the Mac's own CPU), with every download checked against a SHA-256 in `app/docker/Dockerfile`. The image grew to about 235 MB.

Tested on the Mac in the arm64 container: Piper speaks the Dutch sentences, cached sentences return in about 30 ms, and whisper turned Piper's "Het rode onderdeel zit los! Druk drie keer op rood." back into "Het rode onderdeel zit los, druk drie keer op route." in 1.4 s. Not yet tested: anything on the Pi, ElevenLabs with a real key, the DualSense microphone, children's voices.

## Decisions

- **Languages** (*user*). Dutch first, then English too. Piper speaks locally (`nl_NL-alex-medium`, CC0, and `en_GB-alba-medium`, CC BY 4.0, which needs credit; both picked by the model). whisper.cpp recognises speech on the Pi, told the family language.
- **Input** (*user*). Speech comes through the DualSense microphones with push-to-talk on the mute button. Recognised speech is shown to the director and on the TV as a check, and does nothing else yet.
- **What may leave the house.** Only the narrator's fixed sentences, made once and cached on the Pi, and storyteller lines that contain no player's name, may go to ElevenLabs. Anything with a name in it, including a storyteller line naming anyone in the people list, is spoken by Piper only. Children's audio is processed in memory on the Pi and never stored or sent.
- **Language of generated text.** The narrator's fixed sentences exist per language in `app/shared/phrases.ts`. The storyteller and art director are told to write in the family language.
