<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { Command, SetupStatus } from '#shared/protocol.ts';

// Credentials go to the Pi's database and are never shown again; only whether they are saved.
const props = defineProps<{ status: SetupStatus | undefined; phoneUrls: string[]; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

const apiKey = ref('');
const voiceId = ref('');
const model = ref('eleven_multilingual_v2');
const clientId = ref('');
const deviceName = ref('WiiM');
// Fill the fields from what the Pi has saved, only when that changes: status arrives every few seconds
// and must not overwrite what is being typed.
watch(() => props.status?.elevenlabs.voiceId, value => { voiceId.value ||= value ?? ''; }, { immediate: true });
watch(() => props.status?.elevenlabs.model, value => { if (value) model.value = value; }, { immediate: true });
watch(() => props.status?.spotify.clientId, value => { clientId.value = value ?? ''; }, { immediate: true });
watch(() => props.status?.spotify.deviceName, value => { if (value) deviceName.value = value; }, { immediate: true });

function saveElevenLabs() {
  emit('send', { type: 'setup-elevenlabs', apiKey: apiKey.value.trim() || null, voiceId: voiceId.value.trim(), model: model.value.trim() });
  apiKey.value = '';
}
const saveSpotify = () => emit('send', { type: 'setup-spotify', clientId: clientId.value.trim(), deviceName: deviceName.value.trim() });

// Spotify sends the login back to the Pi's HTTPS port, at the name this page was opened with.
const securePort = computed(() => (props.phoneUrls[0] ? new URL(props.phoneUrls[0]).port : undefined));
const redirectUri = computed(() => securePort.value && `https://${location.hostname}:${securePort.value}/setup/spotify/callback`);
const copy = (text: string) => void navigator.clipboard?.writeText(text);
const test = () => void new Audio('/voice/phrase/voice-test').play().catch(() => {});
</script>

<template>
  <form class="panel setup" aria-labelledby="elevenlabs-heading" @submit.prevent="saveElevenLabs">
    <h2 id="elevenlabs-heading">ElevenLabs voice</h2>
    <p class="hint">
      Key: <strong>{{ status?.elevenlabs.key === 'saved' ? `saved (…${status.elevenlabs.keyEnding})` : 'not saved' }}</strong>.
      Create a key and choose a voice that speaks Dutch at elevenlabs.io. Only the game's fixed sentences and the storyteller's own lines are sent, never a line with a player's name; Piper on the Pi speaks everything else.
    </p>
    <fieldset :disabled="disabled">
      <label><span>API key</span><input v-model="apiKey" type="password" autocomplete="off" :placeholder="status?.elevenlabs.key === 'saved' ? 'leave empty to keep the saved key' : ''"></label>
      <label><span>Voice ID</span><input v-model="voiceId" autocomplete="off" required></label>
      <label><span>Model</span><input v-model="model" autocomplete="off" required></label>
      <div class="levers">
        <button type="submit">Save</button>
        <button type="button" :disabled="status?.elevenlabs.key !== 'saved'" @click="test">Listen here</button>
        <button type="button" :disabled="status?.elevenlabs.key !== 'saved'" @click="emit('send', { type: 'setup-elevenlabs-forget' })">Forget the key</button>
      </div>
    </fieldset>
  </form>

  <form class="panel setup" aria-labelledby="spotify-heading" @submit.prevent="saveSpotify">
    <h2 id="spotify-heading">Spotify</h2>
    <p class="hint">Status: <strong>{{ status?.spotify.linked === 'linked' ? 'linked' : 'not linked' }}</strong>. Needs Spotify Premium.</p>
    <p v-if="!redirectUri" class="hint warn">Spotify needs the Pi's HTTPS certificate first (run yarn setup again on the computer you set up from).</p>
    <ol v-else class="hint steps">
      <li>At <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">developer.spotify.com/dashboard</a>, create an app for the Web API with this redirect URI:
        <code>{{ redirectUri }}</code> <button type="button" class="small" @click="copy(redirectUri)">Copy</button></li>
      <li>Paste its client ID below and save.</li>
      <li>Link Spotify and agree. If the browser warns about the Pi's certificate, continue: it is the home certificate.</li>
      <li>Play something on your speaker from the Spotify app once, so Spotify knows it.</li>
    </ol>
    <fieldset :disabled="disabled">
      <label><span>Client ID</span><input v-model="clientId" autocomplete="off" required></label>
      <label><span>Speaker</span><input v-model="deviceName" autocomplete="off" placeholder="the start of its name in Spotify"></label>
      <div class="levers">
        <button type="submit">Save</button>
        <a class="button" :class="{ disabled: !status?.spotify.clientId || !redirectUri }" href="/setup/spotify/login">Link Spotify</a>
        <button type="button" :disabled="!status?.spotify.clientId" @click="emit('send', { type: 'setup-spotify-forget' })">Forget Spotify</button>
      </div>
    </fieldset>
  </form>
</template>
