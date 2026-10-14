import { cutOutPaper, encodeWav, FAMILY_ART_PATH } from '../../shared/family-art.ts';

// Photos from a phone are large; the TV draws at 1080p, so pictures are kept at most this many pixels across.
const LONGEST_SIDE = 1920;
const TAKE_RATE = 22050;

// Any picture the browser can open becomes a PNG, optionally with its white paper made transparent.
export async function pictureToPng(file: File, cutOut: 'cut-out' | 'as-photographed'): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (cutOut === 'cut-out') {
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    cutOutPaper(image.data);
    context.putImageData(image, 0, 0);
  }
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Could not make a PNG'))), 'image/png'));
}

// Any recording the browser can play becomes a mono WAV take, with silence trimmed from both ends.
export async function recordingToWav(file: File): Promise<Blob> {
  const decoded = await new AudioContext().decodeAudioData(await file.arrayBuffer());
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * TAKE_RATE), TAKE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  const loud = (value: number) => Math.abs(value) > 0.02;
  const first = Math.max(0, samples.findIndex(loud) - TAKE_RATE / 50);
  const last = Math.min(samples.length, samples.findLastIndex(loud) + TAKE_RATE / 20);
  return new Blob([encodeWav(last > first ? samples.slice(first, last) : samples, TAKE_RATE) as BlobPart], { type: 'audio/wav' });
}

export async function saveFamilyFile(name: string, body: Blob): Promise<void> {
  const response = await fetch(`${FAMILY_ART_PATH}/${name}`, { method: 'PUT', body });
  if (!response.ok) throw new Error(await response.text());
}

export async function removeFamilyFile(name: string): Promise<void> {
  const response = await fetch(`${FAMILY_ART_PATH}/${name}`, { method: 'DELETE' });
  if (!response.ok) throw new Error(await response.text());
}
