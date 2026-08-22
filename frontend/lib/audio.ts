// Browser audio recording that produces a 16 kHz mono WAV Blob via the
// Web Audio API. This avoids needing ffmpeg/MediaRecorder codec support
// (MediaRecorder often emits webm/opus which is hard to decode server-side
// without ffmpeg). The 16 kHz/mono WAV is exactly what the ML pipeline wants.

export interface WavRecorder {
  start: () => Promise<void>;
  stop: () => Promise<Blob>;
  cancel: () => void;
  getLevel: () => number;
  isRecording: () => boolean;
}

export function createWavRecorder(targetSampleRate = 16000): WavRecorder {
  let audioContext: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let processor: ScriptProcessorNode | null = null;
  let chunks: Float32Array[] = [];
  let recording = false;
  let level = 0;

  const floatTo16BitPCWav = (samples: Float32Array, sampleRate: number): Blob => {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const writeString = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };
    writeString(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // byte rate
    view.setUint16(32, 2, true); // block align
    view.setUint16(34, 16, true); // bits per sample
    writeString(36, "data");
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return new Blob([view], { type: "audio/wav" });
  };

  // Simple low-pass + downsample by integer factor when possible.
  const downsample = (input: Float32Array, fromRate: number, toRate: number) => {
    if (fromRate === toRate) return input;
    const ratio = fromRate / toRate;
    const newLen = Math.round(input.length / ratio);
    const result = new Float32Array(newLen);
    let pos = 0;
    for (let i = 0; i < newLen; i++) {
      const start = Math.floor(pos);
      const next = Math.floor(pos + ratio);
      let sum = 0;
      let count = 0;
      for (let j = start; j < next && j < input.length; j++) {
        sum += input[j];
        count++;
      }
      result[i] = count ? sum / count : 0;
      pos += ratio;
    }
    return result;
  };

  return {
    async start() {
      if (recording) return;
      chunks = [];
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
      const Ctx =
        (window as any).AudioContext || (window as any).webkitAudioContext;
      const ctx: AudioContext = new Ctx();
      audioContext = ctx;
      source = ctx.createMediaStreamSource(stream);
      processor = ctx.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (e) => {
        if (!recording) return;
        const data = e.inputBuffer.getChannelData(0);
        chunks.push(new Float32Array(data));
        // RMS level for VU meter
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
        level = Math.sqrt(sum / data.length);
      };
      source.connect(processor);
      // ScriptProcessor needs to be connected to destination to fire.
      processor.connect(audioContext.destination);
      recording = true;
    },

    async stop() {
      if (!recording || !audioContext) {
        return new Blob([], { type: "audio/wav" });
      }
      recording = false;
      const nativeRate = audioContext.sampleRate;
      // Stitch chunks
      const total = chunks.reduce((acc, c) => acc + c.length, 0);
      const combined = new Float32Array(total);
      let offset = 0;
      for (const c of chunks) {
        combined.set(c, offset);
        offset += c.length;
      }
      const downsampled = downsample(combined, nativeRate, targetSampleRate);
      const blob = floatTo16BitPCWav(downsampled, targetSampleRate);

      try {
        processor?.disconnect();
        source?.disconnect();
        stream?.getTracks().forEach((t) => t.stop());
        await audioContext.close();
      } catch {
        /* ignore */
      }
      audioContext = null;
      stream = null;
      processor = null;
      source = null;
      chunks = [];
      level = 0;
      return blob;
    },

    cancel() {
      recording = false;
      try {
        processor?.disconnect();
        source?.disconnect();
        stream?.getTracks().forEach((t) => t.stop());
        audioContext?.close();
      } catch {
        /* ignore */
      }
      audioContext = null;
      stream = null;
      chunks = [];
    },

    getLevel: () => level,
    isRecording: () => recording,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}
