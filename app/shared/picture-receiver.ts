// The TV's end of the live picture from a phone (decision 91): it answers the phone's offer over WebRTC and shows what
// arrives. The Pi only passes on how the two find each other; the picture is shown, never recorded, kept or sent on.
import type { PictureSignal } from './lab.ts';

export type PictureState = 'waiting' | 'connecting' | 'live' | 'dropped' | 'failed';

export class PictureReceiver {
  connection: RTCPeerConnection | undefined;
  private readonly video: HTMLVideoElement;
  private readonly send: (signal: PictureSignal) => void;
  private readonly changed: (state: PictureState) => void;
  // Candidates that arrive before the offer is set wait their turn.
  private settled: Promise<void> = Promise.resolve();

  constructor(video: HTMLVideoElement, send: (signal: PictureSignal) => void, changed: (state: PictureState) => void) {
    this.video = video;
    this.send = send;
    this.changed = changed;
    video.muted = true;
    video.playsInline = true;
  }

  signal(received: PictureSignal): void {
    if (received.kind === 'offer') this.settled = this.answer(received.sdp).catch(() => this.stop('failed'));
    else if (received.kind === 'candidate') {
      const made = this.connection;
      this.settled = this.settled.then(() => made?.addIceCandidate(received.candidate ? { candidate: received.candidate, sdpMid: received.mid, sdpMLineIndex: received.line } : null)).catch(() => {});
    } else if (received.kind === 'hang-up') this.stop('waiting');
  }

  // Ends the picture. `tell` also lets the phone know, so it stops its camera.
  hangUp(tell: 'tell-phone' | 'quiet' = 'tell-phone'): void {
    if (this.connection && tell === 'tell-phone') this.send({ kind: 'hang-up' });
    this.stop('waiting');
  }

  private stop(state: PictureState) {
    this.connection?.close();
    this.connection = undefined;
    this.video.srcObject = null;
    this.changed(state);
  }

  private async answer(sdp: string) {
    this.stop('connecting');
    const made = new RTCPeerConnection({ iceServers: [] });
    this.connection = made;
    made.onicecandidate = event => this.send({ kind: 'candidate', candidate: event.candidate?.candidate ?? '', mid: event.candidate?.sdpMid ?? null, line: event.candidate?.sdpMLineIndex ?? null });
    made.ontrack = event => {
      this.video.srcObject = event.streams[0] ?? new MediaStream([event.track]);
      void this.video.play();
    };
    made.onconnectionstatechange = () => {
      if (this.connection !== made) return;
      if (made.connectionState === 'connected') this.changed('live');
      if (made.connectionState === 'disconnected') this.changed('dropped');
      if (made.connectionState === 'failed') this.stop('failed');
    };
    await made.setRemoteDescription({ type: 'offer', sdp });
    await made.setLocalDescription(await made.createAnswer());
    this.send({ kind: 'answer', sdp: made.localDescription!.sdp });
  }
}
