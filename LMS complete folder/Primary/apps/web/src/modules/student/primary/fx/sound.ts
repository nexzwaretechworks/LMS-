import { usePrefsStore } from '../state/prefs';

// Web Audio synth ported from the demo (js/app.js playSound). Silent unless the child has turned sound on.
export type SoundType = 'chime' | 'celebration' | 'pop' | 'click';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(a: AudioContext, type: OscillatorType, at: number, freqs: [number, number][], vol: number, dur: number) {
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.connect(gain);
  gain.connect(a.destination);
  osc.type = type;
  freqs.forEach(([f, t], i) =>
    i === 0 ? osc.frequency.setValueAtTime(f, at + t) : osc.frequency.exponentialRampToValueAtTime(f, at + t),
  );
  gain.gain.setValueAtTime(vol, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
  osc.start(at);
  osc.stop(at + dur);
}

export function playSound(type: SoundType): void {
  if (!usePrefsStore.getState().prefs.sound) return;
  const a = audio();
  if (!a) return;
  const now = a.currentTime;
  switch (type) {
    case 'chime':
      tone(a, 'sine', now, [[587.33, 0], [880, 0.15], [1174.66, 0.3]], 0.2, 0.5);
      break;
    case 'celebration':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(a, 'triangle', now + i * 0.08, [[f, 0]], 0.18, 0.6));
      break;
    case 'pop':
      tone(a, 'sine', now, [[320, 0], [640, 0.08]], 0.25, 0.12);
      break;
    case 'click':
      tone(a, 'sine', now, [[440, 0]], 0.1, 0.06);
      break;
  }
}
