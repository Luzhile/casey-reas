(function (global) {
  'use strict';

  /**
   * Procedural Web Audio Soundscape (strictly muted until user enables)
   * Minimalist analog drone & micro-pulses honoring Jan St. Werner's work
   * on Compressed Cinema and subtle generative acoustic ticks for Act II/III.
   */
  class ProceduralAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.droneOscA = null;
      this.droneOscB = null;
      this.droneFilter = null;
      this.droneGain = null;
      this.enabled = false;
      this.slideIndex = 0;
    }

    _init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      // Subtle low-pass filtered cinema bed
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 180;
      this.droneFilter.Q.value = 2.2;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.22;

      this.droneOscA = this.ctx.createOscillator();
      this.droneOscA.type = 'sine';
      this.droneOscA.frequency.value = 55; // A1

      this.droneOscB = this.ctx.createOscillator();
      this.droneOscB.type = 'triangle';
      this.droneOscB.frequency.value = 82.41; // E2

      this.droneOscA.connect(this.droneFilter);
      this.droneOscB.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.master);

      this.droneOscA.start();
      this.droneOscB.start();
    }

    toggle() {
      this._init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.14 : 0.0001, now, 0.25);
      if (this.enabled) {
        this.updateForSlide(this.slideIndex);
      }
      return this.enabled;
    }

    updateForSlide(index) {
      this.slideIndex = index;
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;

      // Darkroom WebGL chapters (0 & 6): resonant analog cinema bed
      // Processing Cobalt (2) & Origin (1): crisp crystalline tone
      // Archival Gallery & Split (3, 4, 5, 7): subtle airy harmonic hum
      if (index === 0 || index === 6) {
        this.droneOscA.frequency.setTargetAtTime(55, now, 0.6);
        this.droneOscB.frequency.setTargetAtTime(82.41, now, 0.6);
        this.droneFilter.frequency.setTargetAtTime(215, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.28, now, 0.5);
      } else if (index === 1 || index === 2) {
        this.droneOscA.frequency.setTargetAtTime(146.83, now, 0.6);
        this.droneOscB.frequency.setTargetAtTime(220, now, 0.6);
        this.droneFilter.frequency.setTargetAtTime(150, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.08, now, 0.5);
      } else {
        this.droneOscA.frequency.setTargetAtTime(110, now, 0.6);
        this.droneOscB.frequency.setTargetAtTime(164.81, now, 0.6);
        this.droneFilter.frequency.setTargetAtTime(135, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.07, now, 0.5);
      }
    }

    modulate(nx, ny) {
      if (!this.ctx || !this.enabled || !this.droneFilter) return;
      const now = this.ctx.currentTime;
      if (this.slideIndex <= 1) {
        this.droneFilter.frequency.setTargetAtTime(120 + nx * 360, now, 0.15);
      }
    }

    ping(freq, duration) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq || 440, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (duration || 0.22));
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + (duration || 0.22) + 0.02);
    }
  }

  global.ReasApp = global.ReasApp || {};
  global.ReasApp.ProceduralAudio = ProceduralAudio;
})(window);
