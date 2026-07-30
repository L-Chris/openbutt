// ============================================================
// AudioSystem.js — Procedural sound synthesis via Web Audio API
// No external audio files needed.
// ============================================================

import { AUDIO_CONFIG } from '../core/Constants.js';
import { eventBus, Events } from '../core/EventBus.js';
import { gameState } from '../core/GameState.js';

export class AudioSystem {
  constructor() {
    this._ctx = null;
    this._master = null;
    this._noiseBuffer = null;
    this._initialized = false;

    // AudioContext must be created/resumed after a user gesture
    const unlock = () => {
      this._ensureContext();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  _ensureContext() {
    if (this._initialized) {
      if (this._ctx.state === 'suspended') this._ctx.resume();
      return;
    }
    this._ctx = new (window.AudioContext || window.webkitAudioContext)();
    this._master = this._ctx.createGain();
    this._master.gain.value = AUDIO_CONFIG.MASTER_VOLUME;
    this._master.connect(this._ctx.destination);

    // Pre-render a white-noise buffer (used for slap transients)
    const len = this._ctx.sampleRate * 0.5;
    this._noiseBuffer = this._ctx.createBuffer(1, len, this._ctx.sampleRate);
    const data = this._noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this._initialized = true;
  }

  setMuted(muted) {
    if (!this._master) return;
    this._master.gain.setTargetAtTime(muted ? 0 : AUDIO_CONFIG.MASTER_VOLUME, this._ctx.currentTime, 0.02);
  }

  /**
   * Slap = noise burst (skin impact) + low thump (body resonance).
   * force ∈ [0..1] scales volume, pitch and thump weight.
   */
  playSlap(force = 0.5) {
    if (!this._initialized || gameState.isMuted) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const f = Math.min(1, Math.max(0, force));
    const pitch = 1 + (Math.random() * 2 - 1) * AUDIO_CONFIG.SLAP_PITCH_VARIANCE;

    // --- Noise transient (the "smack") ---
    const noise = ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;
    noise.playbackRate.value = (0.9 + f * 0.8) * pitch;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1800 + f * 2200;
    noiseFilter.Q.value = 0.8;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(AUDIO_CONFIG.SLAP_VOLUME * (0.5 + f * 0.5), now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09 + f * 0.05);

    noise.connect(noiseFilter).connect(noiseGain).connect(this._master);
    noise.start(now);
    noise.stop(now + 0.2);

    // --- Low thump (body resonance) ---
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(160 + f * 60, now);
    thump.frequency.exponentialRampToValueAtTime(55, now + 0.12);

    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.55 * (0.4 + f * 0.6), now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    thump.connect(thumpGain).connect(this._master);
    thump.start(now);
    thump.stop(now + 0.16);
  }

  /** Soft wobble tone after a big jiggle. */
  playJiggle() {
    if (!this._initialized || gameState.isMuted) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(160, now + 0.25);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(AUDIO_CONFIG.JIGGLE_VOLUME * 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain).connect(this._master);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  /** Rising arpeggio on combo milestones — pitch climbs with stage. */
  playCombo(stage = 1) {
    if (!this._initialized || gameState.isMuted) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const base = 440 * Math.pow(1.12, Math.min(stage, 6));
    const notes = [0, 4, 7, 12]; // major arpeggio

    notes.forEach((semitone, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = base * Math.pow(2, semitone / 12);

      const gain = ctx.createGain();
      const t = now + i * 0.07;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.COMBO_VOLUME * 0.4, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

      osc.connect(gain).connect(this._master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
}
