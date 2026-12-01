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

export function speakSingle(text: string, locale: 'vi-VN' | 'en-US') {
  if (loadSoundMuted()) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale;
    utter.rate = 0.92;
    utter.pitch = 1.12;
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
