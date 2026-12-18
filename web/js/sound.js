// Monktyping Web Audio Synthesizer (Zero-dependency offline mechanical & UI sounds)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.pentatonicIdx = 0;
    this.pentatonicScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  createNoiseBuffer(ctx, duration = 0.04) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.25));
    }
    return buffer;
  }

  playClick(profile, volume = 0.5) {
    if (!profile || profile === 'off' || volume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = Math.min(1, Math.max(0, volume));
    const jitter = 0.94 + Math.random() * 0.12;

    if (profile === 'click' || profile === 'nk_creams' || profile === 'typewriter') {
      // Thocky / tactile mechanical switch synthesis
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, profile === 'typewriter' ? 0.055 : 0.032);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      if (profile === 'nk_creams') {
        filter.frequency.setValueAtTime(1450 * jitter, now);
        filter.Q.setValueAtTime(1.4, now);
      } else if (profile === 'typewriter') {
        filter.frequency.setValueAtTime(3400 * jitter, now);
        filter.Q.setValueAtTime(2.6, now);
      } else {
        filter.frequency.setValueAtTime(2200 * jitter, now);
        filter.Q.setValueAtTime(1.8, now);
      }

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.55, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);

      // Low-end housing thock
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = profile === 'nk_creams' ? 165 : profile === 'typewriter' ? 280 : 210;
      osc.frequency.setValueAtTime(baseFreq * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.028);
      oGain.gain.setValueAtTime(vol * 0.42, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.036);
      return;
    }

    if (profile === 'pop' || profile === 'osu') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const startF = profile === 'osu' ? 580 * jitter : 420 * jitter;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(profile === 'osu' ? 140 : 110, now + 0.045);
      gain.gain.setValueAtTime(vol * 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
      return;
    }

    if (profile === 'hitmarker') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.025);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * 0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      noise.connect(hp);
      hp.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
      return;
    }

    if (profile === 'beep' || profile === 'sine' || profile === 'pentatonic') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = profile === 'beep' ? 'square' : 'sine';
      let freq = 660 * jitter;
      if (profile === 'pentatonic') {
        freq = this.pentatonicScale[this.pentatonicIdx % this.pentatonicScale.length];
        this.pentatonicIdx++;
      } else if (profile === 'sine') {
        freq = 520 * jitter;
      }
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol * (profile === 'beep' ? 0.14 : 0.28), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  }

  playError(profile, volume = 0.5) {
    if (!profile || profile === 'off' || volume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = Math.min(1, Math.max(0, volume));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (profile === 'damage') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.11);
      gain.gain.setValueAtTime(vol * 0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (profile === 'triangle') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(150, now + 0.09);
      gain.gain.setValueAtTime(vol * 0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    } else if (profile === 'square') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(140, now);
      gain.gain.setValueAtTime(vol * 0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else {
      // punch
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      gain.gain.setValueAtTime(vol * 0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }
}

export const soundEngine = new SoundEngine();
