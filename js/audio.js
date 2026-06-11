/* ==========================================================================
   RPG-echec : Audio Engine (Web Audio API)
   No external audio files needed. All sound effects synthesized programmatically.
   ========================================================================== */

class AudioEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
    }

    init() {
        if (this.ctx) return;
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContextClass();
        } catch (e) {
            console.warn("Web Audio API non supportée par ce navigateur.");
        }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    playClick() {
        if (this.muted) return;
        this.init();
        this.resume();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.08);

        gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.08);
    }

    playAttack() {
        if (this.muted) return;
        this.init();
        this.resume();
        if (!this.ctx) return;

        // White Noise Generation for Sword Slash
        const bufferSize = this.ctx.sampleRate * 0.15; // 150ms
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        // Highpass Filter to make it sound like a metallic "shhh"
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1200, this.ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(3000, this.ctx.currentTime + 0.12);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start();
        noise.stop(this.ctx.currentTime + 0.15);
    }

    playFireball() {
        if (this.muted) return;
        this.init();
        this.resume();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(50, this.ctx.currentTime + 0.45);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, this.ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.45);

        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.45);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.45);
    }

    playHeal() {
        if (this.muted) return;
        this.init();
        this.resume();
        if (!this.ctx) return;

        const t = this.ctx.currentTime;
        const notes = [440, 554.37, 659.25, 880]; // A major chord

        notes.forEach((freq, index) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t + index * 0.08);

            gain.gain.setValueAtTime(0, t + index * 0.08);
            gain.gain.linearRampToValueAtTime(0.07, t + index * 0.08 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, t + index * 0.08 + 0.3);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(t + index * 0.08);
            osc.stop(t + index * 0.08 + 0.3);
        });
    }

    playLevelUp() {
        if (this.muted) return;
        this.init();
        this.resume();
        if (!this.ctx) return;

        const t = this.ctx.currentTime;
        // C Major Arpeggio ascending quickly, then a nice chord
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];

        notes.forEach((freq, index) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t + index * 0.05);

            gain.gain.setValueAtTime(0, t + index * 0.05);
            gain.gain.linearRampToValueAtTime(0.08, t + index * 0.05 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, t + index * 0.05 + 0.4);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(t + index * 0.05);
            osc.stop(t + index * 0.05 + 0.4);
        });
    }

    playError() {
        if (this.muted) return;
        this.init();
        this.resume();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(130, this.ctx.currentTime);

        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.15);
    }

    playGameOver() {
        if (this.muted) return;
        this.init();
        this.resume();
        if (!this.ctx) return;

        const t = this.ctx.currentTime;
        const notes = [293.66, 277.18, 261.63, 220.00]; // Descending sad tone

        notes.forEach((freq, index) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, t + index * 0.2);
            osc.frequency.linearRampToValueAtTime(freq - 30, t + index * 0.2 + 0.25);

            gain.gain.setValueAtTime(0, t + index * 0.2);
            gain.gain.linearRampToValueAtTime(0.1, t + index * 0.2 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, t + index * 0.2 + 0.25);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(t + index * 0.2);
            osc.stop(t + index * 0.2 + 0.25);
        });
    }
}

export const audio = new AudioEngine();
