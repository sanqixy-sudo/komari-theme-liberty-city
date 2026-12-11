class TacticalAudioSynth {
  private ctx: AudioContext | null = null;
  private enabled = false;

  setEnabled(value: boolean) {
    this.enabled = value;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Crisp GTA pause menu tick */
  playMenuTick() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  /** Orbital reticle magnetic lock-on double chirp */
  playTargetLock() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.065].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(idx === 0 ? 880 : 1320, now + offset);
      gain.gain.setValueAtTime(0.065, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  /** Orbital cannon charge-up + pulse discharge */
  playOrbitalScan() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Rising charge hum
    const charge = ctx.createOscillator();
    const chargeGain = ctx.createGain();
    charge.type = "sawtooth";
    charge.frequency.setValueAtTime(95, now);
    charge.frequency.exponentialRampToValueAtTime(420, now + 0.72);
    chargeGain.gain.setValueAtTime(0.015, now);
    chargeGain.gain.linearRampToValueAtTime(0.07, now + 0.7);
    chargeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    charge.connect(chargeGain);
    chargeGain.connect(ctx.destination);
    charge.start(now);
    charge.stop(now + 0.86);

    // Impact pulse at t=0.72s
    const pulse = ctx.createOscillator();
    const pulseGain = ctx.createGain();
    pulse.type = "sine";
    pulse.frequency.setValueAtTime(220, now + 0.72);
    pulse.frequency.exponentialRampToValueAtTime(46, now + 1.15);
    pulseGain.gain.setValueAtTime(0.11, now + 0.72);
    pulseGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.18);
    pulse.connect(pulseGain);
    pulseGain.connect(ctx.destination);
    pulse.start(now + 0.72);
    pulse.stop(now + 1.2);
  }

  /** Subtle wanted-level alert tone */
  playWantedAlert() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(720, now + 0.08);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }
}

export const tacticalSfx = new TacticalAudioSynth();
