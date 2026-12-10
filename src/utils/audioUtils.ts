import { validateCloneAudioDuration } from './studioLogic';

export async function getAudioDurationSec(blob: Blob): Promise<number> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    return audioBuffer.duration;
  } finally {
    await ctx.close();
  }
}

export function encodeAudioBufferToWavBlob(audioBuffer: AudioBuffer): Blob {
  const numChannels = 1;
  const sampleRate = audioBuffer.sampleRate;
  const length = audioBuffer.length;
  const channelData = audioBuffer.getChannelData(0);

  // Mix down to mono if stereo
  const mono = new Float32Array(length);
  if (audioBuffer.numberOfChannels > 1) {
    const ch1 = audioBuffer.getChannelData(0);
    const ch2 = audioBuffer.getChannelData(1);
    for (let i = 0; i < length; i++) {
      mono[i] = (ch1[i] + ch2[i]) * 0.5;
    }
  } else {
    mono.set(channelData);
  }

  const buffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, length * 2, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const s = Math.max(-1, Math.min(1, mono[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function convertBlobToWavDataUrl(blob: Blob): Promise<{
  dataUrl: string;
  wavBlob: Blob;
  durationSec: number;
}> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const wavBlob = encodeAudioBufferToWavBlob(audioBuffer);
    const dataUrl = await blobToDataUrl(wavBlob);
    return {
      dataUrl,
      wavBlob,
      durationSec: audioBuffer.duration,
    };
  } finally {
    await ctx.close();
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('ไม่สามารถแปลงไฟล์เสียงเป็น Base64 ได้'));
    };
    reader.onerror = () => reject(new Error('อ่านไฟล์เสียงไม่สำเร็จ'));
    reader.readAsDataURL(blob);
  });
}

export async function prepareReferenceAudio(file: Blob): Promise<{
  dataUrl: string;
  uploadBlob: Blob;
  mimeType: string;
  durationSec: number;
}> {
  const isMp3 = file.type.includes('mpeg') || file.type.includes('mp3');
  const durationSec = await getAudioDurationSec(file);
  const check = validateCloneAudioDuration(durationSec);
  if (!check.valid) {
    throw new Error(check.error);
  }

  if (isMp3) {
    const dataUrl = await blobToDataUrl(file);
    return {
      dataUrl,
      uploadBlob: file,
      mimeType: 'audio/mpeg',
      durationSec,
    };
  }

  // Normalize WAV / WebM / OGG to clean 16-bit PCM WAV for OpenRouter input_references
  const { dataUrl, wavBlob } = await convertBlobToWavDataUrl(file);
  return {
    dataUrl,
    uploadBlob: wavBlob,
    mimeType: 'audio/wav',
    durationSec,
  };
}

export function base64ToMp3Blob(base64: string, mimeType = 'audio/mpeg'): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/** นามสกุลไฟล์ตามชนิดเสียง (HeyGen ได้ WAV, โมเดลอื่นได้ MP3) */
export function audioExtension(mimeType: string | undefined): 'wav' | 'mp3' {
  return mimeType && mimeType.includes('wav') ? 'wav' : 'mp3';
}
