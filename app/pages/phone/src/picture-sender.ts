// The phone's end of the live picture (decision 91): its camera goes straight to the TV over WebRTC, and the Pi only
// passes on how the two find each other. Nothing is recorded or kept.
import type { PictureSignal } from '#shared/lab.ts';

export type SenderState = 'off' | 'starting' | 'connecting' | 'live' | 'failed';
export type SenderProblem = 'no-camera' | 'unreachable';
export type PictureSize = { width: number; height: number };
// What happens when the TV cannot be reached: the camera stops (Madscan, where the picture is the game), or the camera
// stays on for the phone's own use and only the picture to the TV is dropped (the cockpit, which reads colours and objects).
export type WhenUnreachable = 'stop-camera' | 'keep-camera';

export class PictureSender {
  private readonly send: (signal: PictureSignal) => void;
  private readonly changed: (state: SenderState, problem: SenderProblem | null) => void;
  private stream: MediaStream | undefined;
  private connection: RTCPeerConnection | undefined;
  private video: HTMLVideoElement | undefined;
  private settled: Promise<void> = Promise.resolve();
  private readonly unreachable: WhenUnreachable;

  constructor(send: (signal: PictureSignal) => void, changed: (state: SenderState, problem: SenderProblem | null) => void, unreachable: WhenUnreachable = 'stop-camera') {
    this.send = send;
    this.changed = changed;
    this.unreachable = unreachable;
  }

  // The camera's picture once it is on, for reading colours or objects from the same picture the TV shows.
  get picture(): MediaStream | undefined {
    return this.stream;
  }

  get sending(): boolean {
    return this.connection !== undefined;
  }

  async start(video: HTMLVideoElement, size: PictureSize): Promise<void> {
    this.stop();
    this.changed('starting', null);
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: size.width }, height: { ideal: size.height } }, audio: false });
    } catch {
      this.changed('failed', 'no-camera');
      return;
    }
    this.video = video;
    video.srcObject = this.stream;
    void video.play();
    const made = new RTCPeerConnection({ iceServers: [] });
    this.connection = made;
    for (const track of this.stream.getTracks()) made.addTrack(track, this.stream);
    made.onicecandidate = event => this.send({ kind: 'candidate', candidate: event.candidate?.candidate ?? '', mid: event.candidate?.sdpMid ?? null, line: event.candidate?.sdpMLineIndex ?? null });
    // Some phone browsers report only the network side of the connection, so both are watched.
    const watch = () => {
      if (this.connection !== made) return;
      const ice = made.iceConnectionState;
      if (made.connectionState === 'connected' || ice === 'connected' || ice === 'completed') this.changed('live', null);
      if (made.connectionState === 'failed' || ice === 'failed') {
        if (this.unreachable === 'keep-camera') this.hangUp();
        else this.stop();
        this.changed('failed', 'unreachable');
      }
    };
    made.onconnectionstatechange = watch;
    made.oniceconnectionstatechange = watch;
    this.changed('connecting', null);
    await made.setLocalDescription(await made.createOffer());
    this.send({ kind: 'offer', sdp: made.localDescription!.sdp });
  }

  // The TV's answer and candidates; a hang-up from the TV stops the camera.
  signal(received: PictureSignal): void {
    const made = this.connection;
    if (!made) return;
    if (received.kind === 'answer') this.settled = made.setRemoteDescription({ type: 'answer', sdp: received.sdp }).catch(() => {});
    else if (received.kind === 'candidate') {
      this.settled = this.settled.then(() => made.addIceCandidate(received.candidate ? { candidate: received.candidate, sdpMid: received.mid, sdpMLineIndex: received.line } : null)).catch(() => {});
    } else if (received.kind === 'hang-up') {
      this.stop();
      this.changed('off', null);
    }
  }

  // Drops the picture to the TV and keeps the camera on.
  private hangUp(): void {
    if (this.connection) this.send({ kind: 'hang-up' });
    this.connection?.close();
    this.connection = undefined;
  }

  // Turns the camera off and tells the TV.
  stop(): void {
    if (this.connection) this.send({ kind: 'hang-up' });
    this.connection?.close();
    this.connection = undefined;
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = undefined;
    if (this.video) this.video.srcObject = null;
  }
}
