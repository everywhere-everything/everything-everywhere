// Push-to-talk on the TV: hold a DualSense's mute button (or V on a keyboard) and speak into the
// controller's microphone. The recording stays in memory, goes to the Pi for whisper.cpp, and is dropped;
// only the recognised text comes back.
import { encodeWav } from './wav.ts';

export type Hearing = 'idle' | 'listening' | 'thinking';
const SAMPLE_RATE = 16000;
const MAX_SECONDS = 14;
const MIN_SECONDS = 0.3;
// The DualSense's microphone shows up as an audio input named after the controller.
const CONTROLLER_MIC = /dualsense|wireless controller/i;

// Copies each block of microphone samples to the page.
const RECORDER = `registerProcessor('machine-room-recorder', class extends AudioWorkletProcessor {
  process(inputs) { const channel = inputs[0] && inputs[0][0]; if (channel) this.port.postMessage(channel.slice(0)); return true; }
});`;

async function controllerMic(): Promise<string | undefined> {
  const find = async () => (await navigator.mediaDevices.enumerateDevices()).find(device => device.kind === 'audioinput' && CONTROLLER_MIC.test(device.label));
  let found = await find();
  // Device names stay hidden until the page has been allowed a microphone once.
  if (!found && !(await navigator.mediaDevices.enumerateDevices()).some(device => device.label)) {
    const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of probe.getTracks()) track.stop();
    found = await find();
  }
  return found?.deviceId;
}

export class PushToTalk {
  state: Hearing = 'idle';
  onChange: (state: Hearing, text?: string) => void = () => {};
  private context: AudioContext | undefined;
  private stream: MediaStream | undefined;
  private blocks: Float32Array[] = [];
  private limit: ReturnType<typeof setTimeout> | undefined;

  get available(): boolean {
    return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof AudioWorkletNode === 'function';
  }

  private set(state: Hearing, text?: string) {
    this.state = state;
    this.onChange(state, text);
  }

  async start(): Promise<void> {
    if (this.state !== 'idle' || !this.available) return;
    this.set('listening');
    this.blocks = [];
    try {
      const deviceId = await controllerMic();
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: deviceId ? { exact: deviceId } : undefined, channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true },
      });
      this.context = new AudioContext({ sampleRate: SAMPLE_RATE });
      await this.context.audioWorklet.addModule(URL.createObjectURL(new Blob([RECORDER], { type: 'text/javascript' })));
      const recorder = new AudioWorkletNode(this.context, 'machine-room-recorder');
      recorder.port.onmessage = event => this.blocks.push(event.data as Float32Array);
      this.context.createMediaStreamSource(this.stream).connect(recorder);
      this.limit = setTimeout(() => void this.stop(), MAX_SECONDS * 1000);
    } catch {
      this.release();
      this.set('idle', '');
    }
  }

  private release() {
    clearTimeout(this.limit);
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    void this.context?.close();
    this.stream = undefined;
    this.context = undefined;
  }

  async stop(): Promise<void> {
    if (this.state !== 'listening') return;
    this.release();
    const length = this.blocks.reduce((sum, block) => sum + block.length, 0);
    const samples = new Float32Array(length);
    let offset = 0;
    for (const block of this.blocks) { samples.set(block, offset); offset += block.length; }
    this.blocks = [];
    if (length < SAMPLE_RATE * MIN_SECONDS) { this.set('idle'); return; }
    this.set('thinking');
    try {
      const response = await fetch('/voice/listen', { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: encodeWav(samples, SAMPLE_RATE) });
      const { text } = response.ok ? await response.json() as { text: string } : { text: '' };
      this.set('idle', text);
    } catch {
      this.set('idle', '');
    }
  }
}
