/**
 * Lightweight Web Audio API sound helper for Fire Truck Run.
 * Zero external audio files required.
 */
(function () {
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.engineOsc = null;
      this.engineGain = null;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted && this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
      return this.muted;
    }

    updateEngine(speedRatio, active) {
      if (!this.ctx) return;
      if (!this.engineOsc) {
        this.engineOsc = this.ctx.createOscillator();
        this.engineGain = this.ctx.createGain();
        this.engineOsc.type = "triangle";
        this.engineOsc.frequency.value = 58;
        this.engineGain.gain.value = 0.0001;
        this.engineOsc.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      }
      const now = this.ctx.currentTime;
      if (this.muted || !active) {
        this.engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
        return;
      }
      const targetFreq = 54 + Math.max(0, Math.min(1, speedRatio)) * 58;
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.025, now, 0.08);
    }

    tone({ freq = 440, endFreq = null, duration = 0.12, type = "sine", gain = 0.08 }) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const vol = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      vol.gain.setValueAtTime(gain, now);
      vol.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(vol);
      vol.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playPickup() {
      this.tone({ freq: 520, endFreq: 880, duration: 0.12, type: "triangle", gain: 0.1 });
      setTimeout(() => {
        this.tone({ freq: 780, endFreq: 1120, duration: 0.1, type: "sine", gain: 0.07 });
      }, 55);
    }

    playStar() {
      this.tone({ freq: 660, endFreq: 990, duration: 0.11, type: "triangle", gain: 0.11 });
      setTimeout(() => {
        this.tone({ freq: 990, endFreq: 1320, duration: 0.16, type: "triangle", gain: 0.09 });
      }, 70);
    }

    playBoost() {
      // Quick cartoon siren chirp
      this.tone({ freq: 480, endFreq: 820, duration: 0.18, type: "sawtooth", gain: 0.045 });
      setTimeout(() => {
        this.tone({ freq: 820, endFreq: 520, duration: 0.16, type: "sawtooth", gain: 0.04 });
      }, 140);
    }

    playCrash() {
      this.tone({ freq: 180, endFreq: 55, duration: 0.28, type: "square", gain: 0.12 });
      this.tone({ freq: 110, endFreq: 42, duration: 0.32, type: "sawtooth", gain: 0.1 });
    }

    playStart() {
      this.tone({ freq: 440, endFreq: 554, duration: 0.1, type: "triangle", gain: 0.09 });
      setTimeout(() => this.tone({ freq: 554, endFreq: 659, duration: 0.1, type: "triangle", gain: 0.09 }), 80);
      setTimeout(() => this.tone({ freq: 659, endFreq: 880, duration: 0.18, type: "triangle", gain: 0.1 }), 160);
    }

    playSwitch() {
      this.tone({ freq: 587, endFreq: 880, duration: 0.1, type: "sine", gain: 0.09 });
    }

    playMissionComplete() {
      this.tone({ freq: 523, endFreq: 523, duration: 0.1, type: "triangle", gain: 0.1 });
      setTimeout(() => this.tone({ freq: 659, endFreq: 659, duration: 0.1, type: "triangle", gain: 0.1 }), 90);
      setTimeout(() => this.tone({ freq: 784, endFreq: 784, duration: 0.1, type: "triangle", gain: 0.1 }), 180);
      setTimeout(() => this.tone({ freq: 1046, endFreq: 1046, duration: 0.24, type: "triangle", gain: 0.12 }), 270);
    }

    playGameOver() {
      this.tone({ freq: 392, endFreq: 330, duration: 0.18, type: "triangle", gain: 0.1 });
      setTimeout(() => this.tone({ freq: 311, endFreq: 220, duration: 0.32, type: "sawtooth", gain: 0.08 }), 170);
    }
  }

  window.SoundFX = SoundFX;
})();
