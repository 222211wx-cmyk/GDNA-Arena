/**
 * Tiny, asset-free call tones. AudioContext is deliberately created only from
 * enable(), which is expected to be called from a click/tap. Browsers are
 * allowed to reject it; callers can expose that state instead of pretending a
 * ringtone is playing.
 */
import { loadCustomRingtone, ringtoneChoice, type RingtoneChoice } from "./ringtone-choice";

type Note = [frequency: number, atMs: number, durationMs: number];

const MELODIES: Record<Exclude<RingtoneChoice, "custom">, { notes: Note[]; everyMs: number }> = {
  classic: { notes: [[880, 0, 150], [1_100, 190, 150]], everyMs: 2_300 },
  chime: { notes: [[523, 0, 260], [659, 250, 260], [784, 500, 260], [1_047, 750, 450]], everyMs: 2_400 },
  marimba: { notes: [[988, 0, 110], [784, 140, 110], [988, 280, 110], [1_319, 420, 220], [988, 700, 110], [784, 840, 220]], everyMs: 2_000 },
  phone: { notes: [[1_400, 0, 70], [1_800, 80, 70], [1_400, 160, 70], [1_800, 240, 70], [1_400, 320, 70], [1_800, 400, 70], [1_400, 480, 70], [1_800, 560, 70]], everyMs: 1_800 },
};

export class CallRingtone {
  private static readonly AUDIBLE_GAIN = 0.18;
  private context: AudioContext | null = null;
  private timer: number | null = null;
  private delayedBeeps = new Set<number>();
  private oscillators = new Set<OscillatorNode>();
  private custom: AudioBufferSourceNode | null = null;
  private generation = 0;

  async enable(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const AudioContextCtor = window.AudioContext
      ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return false;
    try {
      this.context ??= new AudioContextCtor();
      await this.context.resume();
      return this.context.state === "running";
    } catch {
      return false;
    }
  }

  private beep(frequency: number, durationMs: number) {
    const context = this.context;
    if (!context || context.state !== "running") return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    // Loud enough to be useful on mobile speakers, while remaining well below
    // full-scale gain to avoid clipping and startling volume spikes.
    gain.gain.exponentialRampToValueAtTime(CallRingtone.AUDIBLE_GAIN, context.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + durationMs / 1000);
    oscillator.connect(gain).connect(context.destination);
    this.oscillators.add(oscillator);
    oscillator.addEventListener("ended", () => this.oscillators.delete(oscillator), { once: true });
    oscillator.start();
    oscillator.stop(context.currentTime + durationMs / 1000 + 0.02);
  }

  start(kind: "incoming" | "ringback"): boolean {
    this.stop();
    if (!this.context || this.context.state !== "running") return false;
    if (kind === "ringback") {
      this.repeat(() => this.beep(440, 260), 3_000);
      return true;
    }
    const choice = ringtoneChoice();
    if (choice === "custom") void this.playCustom(this.generation);
    else this.playMelody(choice);
    return true;
  }

  private repeat(play: () => void, everyMs: number) {
    play();
    this.timer = window.setInterval(play, everyMs);
  }

  private playMelody(choice: Exclude<RingtoneChoice, "custom">) {
    const { notes, everyMs } = MELODIES[choice];
    this.repeat(() => {
      for (const [frequency, atMs, durationMs] of notes) {
        if (!atMs) { this.beep(frequency, durationMs); continue; }
        const delayed = window.setTimeout(() => {
          this.delayedBeeps.delete(delayed);
          this.beep(frequency, durationMs);
        }, atMs);
        this.delayedBeeps.add(delayed);
      }
    }, everyMs);
  }

  /** The user's own song, looped. A missing or undecodable file rings classic. */
  private async playCustom(generation: number) {
    try {
      const file = await loadCustomRingtone();
      const context = this.context;
      if (!file || !context) throw new Error("No custom ringtone");
      const buffer = await context.decodeAudioData(await file.arrayBuffer());
      if (generation !== this.generation) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(context.destination);
      source.start();
      this.custom = source;
    } catch {
      if (generation === this.generation) this.playMelody("classic");
    }
  }

  stop() {
    this.generation += 1;
    try { this.custom?.stop(); } catch { /* source was already stopped */ }
    this.custom = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.delayedBeeps.forEach(timer => clearTimeout(timer));
    this.delayedBeeps.clear();
    this.oscillators.forEach(oscillator => {
      try { oscillator.stop(); } catch { /* oscillator was already stopped */ }
    });
    this.oscillators.clear();
  }

  async close() {
    this.stop();
    const context = this.context;
    this.context = null;
    if (context && context.state !== "closed") {
      try { await context.close(); } catch { /* browser already closed it */ }
    }
  }
}