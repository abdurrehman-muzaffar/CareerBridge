import { greeting, goodbye, hosts } from "./greeting.js";
import { api } from "./common";
// Recording nodes are created only after question playback has ended.
export function deviceVoice() {
  return window.speechSynthesis
    ?.getVoices()
    .find((v) => v.localService && /^en(-|_|$)/i.test(v.lang));
}
export class Voice {
  remote = true;
  nativePlaying = false;
  cancelNative: () => void;
  async native(text, onPlaying) {
    const v = deviceVoice();
    if (!v) throw Error();
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = v;
    speech.lang = v.lang;
    await new Promise<void>((resolve, reject) => {
      let ended = false;
      const finish = (failed = false) => {
        if (ended) return;
        ended = true;
        clearTimeout(timeout);
        this.nativePlaying = false;
        this.cancelNative = null;
        if (failed) {
          window.speechSynthesis.cancel();
          reject(Error("Device voice failed"));
        } else resolve();
      };
      let timeout = setTimeout(() => finish(true), 2500);
      this.cancelNative = () => {
        finish();
        window.speechSynthesis.cancel();
      };
      speech.onstart = () => {
        if (ended) return;
        clearTimeout(timeout);
        timeout = setTimeout(() => finish(true), 90000);
        this.nativePlaying = true;
        onPlaying();
      };
      speech.onend = () => finish();
      speech.onerror = () => finish(true);
      window.speechSynthesis.speak(speech);
    });
  }

  ctx: AudioContext;
  analyser: AnalyserNode;
  cache = new Map<string, AudioBuffer>();
  stream: MediaStream;
  player: AudioBufferSourceNode;
  stopInput: () => void;
  module: Promise<void>;
  async init() {
    if (!this.ctx || this.ctx.state === "closed") this.ctx = new AudioContext();
    await this.ctx.resume();
  }
  async mic() {
    if (!navigator.mediaDevices?.getUserMedia || !this.ctx.audioWorklet)
      throw Error(
        "Open in a secure browser with microphone support, or type your answer.",
      );
    this.module ??= this.ctx.audioWorklet.addModule("/microphone.js");
    await this.module;
    if (!this.stream?.active)
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
  }
  pending = new Map<string, Promise<AudioBuffer>>();
  async prepare(text, voice) {
    if (voice === "instant") return;
    const key = voice + text;
    if (this.cache.has(key)) return this.cache.get(key);
    const ctx = this.ctx;
    if (!this.pending.has(key)) {
      const file =
        text === greeting(hosts[voice])
          ? "welcome"
          : text === goodbye
            ? "close"
            : "";
      const synth = () =>
        api("voice/speak", { text, voice, remote: this.remote }, "POST", true);
      const pending = (
        file
          ? fetch("/voices/" + voice + "-" + file + ".mp3")
              .then((r) => {
                if (!r.ok) throw Error();
                return r.blob();
              })
              .catch(synth)
          : synth()
      )
        .then((blob) => blob.arrayBuffer())
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((audio) => {
          if (this.cache.size >= 4)
            this.cache.delete(this.cache.keys().next().value);
          this.cache.set(key, audio);
          return audio;
        })
        .finally(() => this.pending.delete(key));
      this.pending.set(key, pending);
    }
    return await this.pending.get(key);
  }
  async play(text, voice, valid, onPlaying) {
    await this.init();
    if (!valid()) return;
    if (voice === "instant") {
      try {
        await this.native(text, onPlaying);
        return;
      } catch {
        if (!valid()) return;
        voice = "af_heart";
      }
    }
    const audio = await this.prepare(text, voice);
    if (!valid()) return;
    const source = this.ctx.createBufferSource();
    source.buffer = audio;
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    source.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    this.player = source;
    onPlaying();
    await new Promise<void>((resolve) => {
      source.onended = () => {
        source.disconnect();
        if (this.player === source) this.player = null;
        resolve();
      };
      source.start();
    });
  }
  async replay(buffer: ArrayBuffer, valid: () => boolean) {
    await this.init();
    if (!valid()) return;
    const pcm = new Int16Array(buffer),
      audio = this.ctx.createBuffer(1, pcm.length, 16000);
    const samples = audio.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768;
    const source = this.ctx.createBufferSource();
    source.buffer = audio;
    source.connect(this.ctx.destination);
    this.player = source;
    await new Promise<void>((resolve) => {
      source.onended = () => {
        if (this.player === source) this.player = null;
        source.disconnect();
        resolve();
      };
      source.start();
    });
  }
  async listen(auto, onMeter, done, valid, pause = 2.2) {
    await this.init();
    await this.mic();
    if (!valid()) {
      this.release();
      return;
    }
    const input = this.ctx.createMediaStreamSource(this.stream),
      node = new AudioWorkletNode(this.ctx, "microphone");
    const rate = this.ctx.sampleRate;
    const chunks: Float32Array[] = [];
    let length = 0,
      last = 0,
      start = -1,
      talk = 0,
      ended = false;
    this.stopInput = async () => {
      if (ended) return;
      ended = true;
      node.port.onmessage = null;
      input.disconnect();
      node.disconnect();
      this.release();
      if (!valid()) return;
      if (talk < 0.25) {
        done(null, 0);
        return;
      }
      const samples = new Float32Array(length);
      let offset = 0;
      for (const chunk of chunks) {
        samples.set(chunk, offset);
        offset += chunk.length;
      }
      const from = Math.max(0, start - 0.4),
        to = Math.min(length / rate, last + 0.45);
      const pcm = new Int16Array(Math.floor((to - from) * 16000));
      for (let i = 0; i < pcm.length; i++) {
        const a = Math.floor((from + i / 16000) * rate),
          b = Math.floor((from + (i + 1) / 16000) * rate);
        let sum = 0;
        for (let k = a; k < b; k++) sum += samples[k] || 0;
        pcm[i] = Math.max(
          -32768,
          Math.min(32767, Math.round((32767 * sum) / (b - a))),
        );
      }
      done(pcm.buffer, last - start);
    };
    node.port.onmessage = ({ data }) => {
      if (ended || !valid()) return;
      chunks.push(data);
      length += data.length;
      const seconds = length / rate,
        level = Math.sqrt(data.reduce((s, x) => s + x * x, 0) / data.length);
      if (level > 0.012) {
        last = seconds;
        talk += data.length / rate;
        if (start < 0) start = seconds;
      }
      onMeter(seconds, level);
      if (
        seconds >= 105 ||
        (auto && talk > 0.25 && seconds - last > pause) ||
        (!last && seconds >= 18)
      )
        this.stopInput();
    };
    input.connect(node);
    node.connect(this.ctx.destination);
  }
  release() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
  stop() {
    this.cancelNative?.();
    this.player?.stop();
    this.player = null;
    this.stopInput?.();
    this.stopInput = null;
    this.release();
  }
  dispose() {
    this.stop();
    this.ctx?.close();
    this.module = null;
  }
}
