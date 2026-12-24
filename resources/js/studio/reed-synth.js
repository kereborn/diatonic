import { midiToFreq } from './midi.js';

export class ReedSynth {
    constructor() {
        this.ctx = null;
        this.activeNodes = [];
    }

    ensureContext() {
        if (typeof window === 'undefined') return null;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!this.ctx) {
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    playMidis(midis, durationSec, voice = 'treble') {
        const ctx = this.ensureContext();
        if (!ctx || !midis.length) return;

        const now = ctx.currentTime;
        const release = Math.min(0.08, durationSec * 0.25);
        const noteLen = Math.max(0.06, durationSec - release);
        const peakGain = (voice === 'bass' ? 0.1 : 0.08) / Math.sqrt(midis.length);

        for (const midi of midis) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = voice === 'bass' ? 'triangle' : 'sawtooth';
            osc.frequency.setValueAtTime(midiToFreq(midi), now);

            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(voice === 'bass' ? 700 : 2400, now);

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
            gain.gain.setValueAtTime(peakGain, now + noteLen);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + noteLen + release);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now);
            osc.stop(now + noteLen + release + 0.02);

            this.activeNodes.push(osc);
            osc.onended = () => {
                this.activeNodes = this.activeNodes.filter((n) => n !== osc);
            };
        }
    }

    stopAll() {
        for (const osc of this.activeNodes) {
            try {
                osc.stop();
                osc.disconnect();
            } catch {
                // Ignore already-stopped nodes.
            }
        }
        this.activeNodes = [];
    }
}
