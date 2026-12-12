class FutsalSoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    this.getContext();
  }

  setMuted(m) {
    this.muted = Boolean(m);
  }

  isMuted() {
    return this.muted;
  }

  getContext() {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration, type = 'triangle', gainPeak = 0.14, delay = 0, endFreq = null) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  blowWhistle(startOffset, duration) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2680, now);
    osc.frequency.linearRampToValueAtTime(2840, now + duration * 0.45);
    osc.frequency.linearRampToValueAtTime(2580, now + duration);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(36, now);
    lfoGain.gain.setValueAtTime(165, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.setValueAtTime(0.09, Math.max(now + 0.02, now + duration - 0.04));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + duration + 0.02);
    lfo.stop(now + duration + 0.02);
  }

  playUiClick() {
    this.tone(540, 0.045, 'triangle', 0.08, 0, 680);
  }

  playKick(hard = false) {
    if (hard) {
      this.tone(240, 0.14, 'square', 0.15, 0, 65);
      this.tone(150, 0.16, 'triangle', 0.16, 0, 48);
    } else {
      this.tone(290, 0.09, 'triangle', 0.13, 0, 95);
    }
  }

  playSteal() {
    this.tone(480, 0.06, 'triangle', 0.1, 0, 740);
    this.tone(760, 0.08, 'sine', 0.08, 0.04, 980);
  }

  playPost() {
    this.tone(820, 0.22, 'triangle', 0.16, 0, 620);
    this.tone(1240, 0.18, 'sine', 0.1, 0.01, 900);
  }

  playWhistleShort() {
    this.blowWhistle(0, 0.16);
  }

  playGoal() {
    this.blowWhistle(0, 0.14);
    this.blowWhistle(0.2, 0.42);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.16, 'triangle', 0.11, 0.15 + idx * 0.08);
    });
  }

  playMatchEnd() {
    this.blowWhistle(0, 0.14);
    this.blowWhistle(0.22, 0.14);
    this.blowWhistle(0.45, 0.55);
  }
}

export const soundEngine = new FutsalSoundEngine();
