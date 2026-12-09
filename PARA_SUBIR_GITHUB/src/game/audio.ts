class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public unlock(): void {
    this.getContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playUiClick(): void {
    this.tone(540, 0.045, 'triangle', 0.08, 0, 680);
  }

  public playThrowFood(): void {
    this.tone(310, 0.12, 'sine', 0.09, 0, 560);
  }

  public playEatCrunch(): void {
    this.tone(240, 0.07, 'square', 0.06, 0, 140);
    this.tone(280, 0.07, 'square', 0.06, 0.09, 170);
    this.tone(523.25, 0.13, 'triangle', 0.12, 0.17, 659.25);
  }

  public playPetHappy(): void {
    this.tone(440, 0.09, 'sine', 0.1, 0);
    this.tone(554.37, 0.1, 'sine', 0.1, 0.07);
    this.tone(659.25, 0.16, 'triangle', 0.11, 0.14);
  }

  public playCashReward(): void {
    this.tone(659.25, 0.09, 'triangle', 0.12, 0);
    this.tone(987.77, 0.11, 'triangle', 0.12, 0.07);
    this.tone(1318.5, 0.2, 'sine', 0.13, 0.14);
  }

  public playWrongBuzzer(): void {
    this.tone(210, 0.16, 'sawtooth', 0.09, 0, 170);
    this.tone(165, 0.24, 'sawtooth', 0.09, 0.15, 115);
  }

  public playCoachWhistleAngry(): void {
    // Classic trilled futsal coach whistle burst!
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2650, now);
    osc.frequency.linearRampToValueAtTime(2820, now + 0.16);
    osc.frequency.linearRampToValueAtTime(2550, now + 0.34);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(160, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.setValueAtTime(0.09, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.4);
    lfo.stop(now + 0.4);
  }

  public playHungerAlert(urgent = false): void {
    if (urgent) {
      this.tone(880, 0.09, 'square', 0.08, 0);
      this.tone(660, 0.09, 'square', 0.08, 0.11);
      this.tone(880, 0.11, 'square', 0.09, 0.22);
      this.tone(660, 0.14, 'square', 0.08, 0.35);
    } else {
      this.tone(740, 0.09, 'triangle', 0.11, 0);
      this.tone(587.33, 0.14, 'triangle', 0.11, 0.12);
    }
  }

  public playLevelUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.15, 'triangle', 0.12, idx * 0.075);
    });
  }

  public playEvolution(): void {
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
    notes.forEach((n, idx) => {
      this.tone(n, 0.22, 'triangle', 0.14, idx * 0.085);
      this.tone(n * 0.5, 0.22, 'sine', 0.08, idx * 0.085);
    });
  }

  public playHeaderBoop(combo: number, power = false): void {
    const baseFreq = Math.min(820, 290 + combo * 18);
    this.tone(baseFreq, 0.085, 'sine', power ? 0.15 : 0.11, 0, baseFreq * 1.45);
    if (power) {
      this.tone(baseFreq * 1.5, 0.09, 'triangle', 0.09, 0.03, baseFreq * 1.9);
    }
  }

  public playBallDrop(): void {
    this.tone(220, 0.14, 'triangle', 0.11, 0, 110);
    this.tone(140, 0.2, 'sine', 0.1, 0.12, 80);
  }

  public playGameOver(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.tone(n, 0.28, 'sine', 0.11, idx * 0.16);
    });
  }
}

export const soundEngine = new SoundEngine();
