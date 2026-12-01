import { loadSoundMuted } from './soundEffects';

export type ForestLang = 'vi' | 'en' | 'both';

function pickVoice(langPrefix: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix.toLowerCase())) ?? null
  );
}

export function stopForestSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakSingle(text: string, locale: 'vi-VN' | 'en-US', gentleWhisper = false) {
  if (loadSoundMuted()) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale;
    utter.rate = gentleWhisper ? 0.84 : 0.9;
    utter.pitch = gentleWhisper ? 1.02 : 1.14;
    utter.volume = gentleWhisper ? 0.75 : 1;
    const voice = pickVoice(locale.slice(0, 2));
    if (voice) utter.voice = voice;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis restrictions
  }
}

/**
 * Speaks a vocabulary item in Vietnamese, English, or Bilingual (Vietnamese -> English)
 * using the browser's built-in Web Speech API (0 KB audio downloads!).
 */
export function speakForestVocab(viText: string, enText: string, lang: ForestLang) {
  if (loadSoundMuted()) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();

    if (lang === 'vi') {
      speakSingle(viText, 'vi-VN');
      return;
    }
    if (lang === 'en') {
      speakSingle(enText, 'en-US');
      return;
    }

    // Bilingual mode: Vietnamese first, then English right after!
    const uVi = new SpeechSynthesisUtterance(viText);
    uVi.lang = 'vi-VN';
    uVi.rate = 0.92;
    uVi.pitch = 1.12;
    const viVoice = pickVoice('vi');
    if (viVoice) uVi.voice = viVoice;

    const uEn = new SpeechSynthesisUtterance(enText);
    uEn.lang = 'en-US';
    uEn.rate = 0.9;
    uEn.pitch = 1.1;
    const enVoice = pickVoice('en');
    if (enVoice) uEn.voice = enVoice;

    uVi.onend = () => {
      try {
        window.speechSynthesis.speak(uEn);
      } catch {
        // ignore
      }
    };

    window.speechSynthesis.speak(uVi);
  } catch {
    // ignore
  }
}

/** Cute synthesized bird "chirp-chirp!" via Web Audio (0 KB) */
export function playBirdChirp() {
  if (loadSoundMuted()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (const offset of [0, 0.14]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1600, now + offset);
      osc.frequency.exponentialRampToValueAtTime(2600, now + offset + 0.07);
      osc.frequency.exponentialRampToValueAtTime(1900, now + offset + 0.11);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.12, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    }
    setTimeout(() => ctx.close().catch(() => {}), 450);
  } catch {
    // ignore
  }
}

/** Playful, non-scary cartoon wolf "awooo!" via Web Audio (0 KB) */
export function playWolfPlayful() {
  if (loadSoundMuted()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.42);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
    setTimeout(() => ctx.close().catch(() => {}), 550);
  } catch {
    // ignore
  }
}

/** Gentle water droplet "bloop!" for Fish & Forest Stream (0 KB) */
export function playWaterBloop() {
  if (loadSoundMuted()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
    setTimeout(() => ctx.close().catch(() => {}), 300);
  } catch {
    // ignore
  }
}

/** Cute bouncy frog "Ộp ộp / Ribbit!" sound via Web Audio (0 KB) */
export function playFrogRibbit() {
  if (loadSoundMuted()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (const offset of [0, 0.17]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now + offset);
      osc.frequency.exponentialRampToValueAtTime(340, now + offset + 0.09);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.11, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    }
    setTimeout(() => ctx.close().catch(() => {}), 420);
  } catch {
    // ignore
  }
}

const PENTATONIC_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0]; // C5, D5, E5, G5, A5

/**
 * Warm wooden Xylophone / Marimba pentatonic note (0..4) for 3-year-old musical play!
 * Every combination of C-D-E-G-A sounds harmonious so toddlers can tap freely!
 */
export function playPentatonicNote(noteIndex: number) {
  if (loadSoundMuted()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freq = PENTATONIC_FREQS[noteIndex % PENTATONIC_FREQS.length];

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    overGain.gain.setValueAtTime(0.001, now);
    overGain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    overtone.connect(overGain);
    gain.connect(ctx.destination);
    overGain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.58);
    overtone.stop(now + 0.2);

    setTimeout(() => ctx.close().catch(() => {}), 680);
  } catch {
    // ignore
  }
}
