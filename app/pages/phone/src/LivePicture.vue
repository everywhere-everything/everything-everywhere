<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { Command } from '#shared/protocol.ts';
import type { LabEvent, PictureSignal } from '#shared/lab.ts';

// The live picture in the lab (decision 91): this phone's camera goes straight to the TV over WebRTC. The Pi only
// passes on how the two find each other. Nothing is recorded or kept, and the camera stops when the page is hidden.
// The lab is a tool for grown-ups, so its words are in English like the rest of the lab.
const props = defineProps<{ listen: (listener: (event: LabEvent) => void) => void }>();
const emit = defineEmits<{ send: [command: Command] }>();
const signal = (value: PictureSignal) => emit('send', { type: 'lab-picture-signal', signal: value });

const SIZES = { small: { width: 640, height: 480 }, large: { width: 1280, height: 720 } } as const;
type Size = keyof typeof SIZES;

const video = ref<HTMLVideoElement>();
const size = ref<Size>('small');
const state = ref<'off' | 'starting' | 'connecting' | 'live' | 'failed'>('off');
const problem = ref('');
let stream: MediaStream | undefined;
let connection: RTCPeerConnection | undefined;
let settled: Promise<void> = Promise.resolve();

async function start() {
  state.value = 'starting';
  problem.value = '';
  try {
    const wanted = SIZES[size.value];
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: wanted.width }, height: { ideal: wanted.height } }, audio: false });
  } catch {
    state.value = 'failed';
    problem.value = 'The camera did not start. It needs the home certificate (see the setup page).';
    return;
  }
  video.value!.srcObject = stream;
  void video.value!.play();
  const made = new RTCPeerConnection({ iceServers: [] });
  connection = made;
  for (const track of stream.getTracks()) made.addTrack(track, stream);
  made.onicecandidate = event => signal({ kind: 'candidate', candidate: event.candidate?.candidate ?? '', mid: event.candidate?.sdpMid ?? null, line: event.candidate?.sdpMLineIndex ?? null });
  // Some phone browsers report only the network side of the connection, so both are watched.
  const changed = () => {
    if (connection !== made) return;
    const ice = made.iceConnectionState;
    if (made.connectionState === 'connected' || ice === 'connected' || ice === 'completed') state.value = 'live';
    if (made.connectionState === 'failed' || ice === 'failed') { stop(); state.value = 'failed'; problem.value = 'The phone and the TV could not reach each other on the Wi-Fi.'; }
  };
  made.onconnectionstatechange = changed;
  made.oniceconnectionstatechange = changed;
  state.value = 'connecting';
  await made.setLocalDescription(await made.createOffer());
  signal({ kind: 'offer', sdp: made.localDescription!.sdp });
}

function stop() {
  if (connection) signal({ kind: 'hang-up' });
  connection?.close();
  connection = undefined;
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = undefined;
  if (video.value) video.value.srcObject = null;
  state.value = 'off';
}

props.listen(event => {
  if (event.source !== 'live-picture' || !connection) return;
  const made = connection;
  const received = event.signal;
  if (received.kind === 'answer') settled = made.setRemoteDescription({ type: 'answer', sdp: received.sdp }).catch(() => {});
  else if (received.kind === 'candidate') {
    settled = settled.then(() => made.addIceCandidate(received.candidate ? { candidate: received.candidate, sdpMid: received.mid, sdpMLineIndex: received.line } : null)).catch(() => {});
  } else if (received.kind === 'hang-up') stop();
});

// The camera turns off as soon as the page is hidden.
const hidden = () => { if (document.hidden) stop(); };
onMounted(() => document.addEventListener('visibilitychange', hidden));
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', hidden);
  stop();
});
</script>

<template>
  <section class="lab">
    <h1>Live picture</h1>
    <p class="hint">This phone's camera goes straight to the TV over the home Wi-Fi. Nothing is recorded or kept.</p>
    <div v-if="state === 'off' || state === 'failed'" class="levers">
      <button type="button" :aria-pressed="size === 'small'" @click="size = 'small'">640 × 480</button>
      <button type="button" :aria-pressed="size === 'large'" @click="size = 'large'">1280 × 720</button>
    </div>
    <button v-if="state === 'off' || state === 'failed'" type="button" class="big" @click="start">Send my camera to the TV</button>
    <button v-else type="button" class="big" @click="stop">Stop</button>
    <p v-if="problem" class="hint">{{ problem }}</p>
    <div v-show="state === 'connecting' || state === 'live'" class="viewfinder none">
      <video ref="video" muted playsinline />
      <span v-if="state === 'live'" class="on-air">The TV can see this</span>
    </div>
    <p v-if="state === 'connecting'" class="hint">Connecting to the TV…</p>
    <p class="hint">To time the delay, press "Time the delay" on the Dev lab page and point this phone at the flashing square so it fills the picture.</p>
  </section>
</template>
