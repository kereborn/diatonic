const SEMITONE_MAP = {
    C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4,
    F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9,
    'A#': 10, Bb: 10, B: 11,
};

const CHORD_INTERVALS = {
    // Triads & bass-bank aliases
    maj: [0, 4, 7],
    major: [0, 4, 7],
    min: [0, 3, 7],
    minor: [0, 3, 7],
    m: [0, 3, 7],
    dim: [0, 3, 6],
    o: [0, 3, 6],
    aug: [0, 4, 8],
    '+': [0, 4, 8],
    '5': [0, 7],

    // Suspended
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    sus: [0, 5, 7],
    '7sus4': [0, 5, 7, 10],

    // Sevenths & half-diminished
    '7': [0, 4, 7, 10],
    dom7: [0, 4, 7, 10],
    maj7: [0, 4, 7, 11],
    M7: [0, 4, 7, 11],
    min7: [0, 3, 7, 10],
    m7: [0, 3, 7, 10],
    dim7: [0, 3, 6, 9],
    o7: [0, 3, 6, 9],
    m7b5: [0, 3, 6, 10],
    'ø7': [0, 3, 6, 10],
    aug7: [0, 4, 8, 10],
    '+7': [0, 4, 8, 10],
    maj7s5: [0, 4, 8, 11],

    // Sixths & adds
    '6': [0, 4, 7, 9],
    maj6: [0, 4, 7, 9],
    m6: [0, 3, 7, 9],
    min6: [0, 3, 7, 9],
    add9: [0, 4, 7, 14],
    madd9: [0, 3, 7, 14],

    // Extensions & alterations
    '9': [0, 4, 7, 10, 14],
    maj9: [0, 4, 7, 11, 14],
    m9: [0, 3, 7, 10, 14],
    min9: [0, 3, 7, 10, 14],
    '7b9': [0, 4, 7, 10, 13],
    '7s9': [0, 4, 7, 10, 15],
    '11': [0, 4, 7, 10, 14, 17],
    '13': [0, 4, 7, 10, 14, 21],
};

function normalizeAccidental(label) {
    return String(label || '')
        .trim()
        .replace(/^['"]|['"]$/g, '')
        .replace(/Db/g, 'C#').replace(/Eb/g, 'D#').replace(/Gb/g, 'F#').replace(/Ab/g, 'G#').replace(/Bb/g, 'A#')
        .replace(/db/g, 'c#').replace(/eb/g, 'd#').replace(/gb/g, 'f#').replace(/ab/g, 'g#').replace(/bb/g, 'a#');
}

function labelToMidi(label) {
    const clean = normalizeAccidental(label);
    const match = clean.match(/^([A-Ga-g][#]?)(-?\d+)$/);
    if (!match) return null;
    const root = match[1][0].toUpperCase() + match[1].slice(1);
    const semis = SEMITONE_MAP[root];
    if (semis === undefined) return null;
    return (parseInt(match[2], 10) + 1) * 12 + semis;
}

function chordToMidis(label) {
    const clean = normalizeAccidental(label);
    const match = clean.match(/^([A-Ga-g][#]?)(maj7|m7|dim7|aug|sus[24]|7|m|maj|dim|min)?$/);
    if (!match) return [];
    const root = match[1][0].toUpperCase() + match[1].slice(1);
    const semis = SEMITONE_MAP[root];
    if (semis === undefined) return [];
    const intervals = CHORD_INTERVALS[match[2] || 'maj'] || CHORD_INTERVALS.maj;
    const baseMidi = 36 + semis;
    return intervals.map((i) => baseMidi + i);
}

function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AccordionAudioEngine {
    constructor() {
        this.ctx = null;
        this.activeVoices = new Map();
    }

    async ensureContext() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            await this.ctx.resume();
        }
        return this.ctx;
    }

    async playMidis(voiceKey, midis, durationSec = null) {
        this.stopVoice(voiceKey);
        const ctx = await this.ensureContext();
        if (!ctx || !midis.length) return;

        const now = ctx.currentTime;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(0.18 / midis.length, now + 0.015);
        master.connect(ctx.destination);

        const oscs = midis.map((midi) => {
            const osc = ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(midiToFreq(midi), now);
            osc.connect(master);
            osc.start(now);
            return osc;
        });

        this.activeVoices.set(voiceKey, { oscs, master, timer: null });

        if (durationSec !== null) {
            const timer = window.setTimeout(() => this.stopVoice(voiceKey), durationSec * 1000);
            this.activeVoices.get(voiceKey).timer = timer;
        }
    }

    stopVoice(voiceKey) {
        const entry = this.activeVoices.get(voiceKey);
        if (!entry) return;
        if (entry.timer) window.clearTimeout(entry.timer);

        if (this.ctx) {
            const now = this.ctx.currentTime;
            entry.master.gain.cancelScheduledValues(now);
            entry.master.gain.setValueAtTime(Math.max(0.0001, entry.master.gain.value), now);
            entry.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
            entry.oscs.forEach((osc) => {
                try { osc.stop(now + 0.035); } catch (_) {}
            });
        }
        this.activeVoices.delete(voiceKey);
    }
}

let boundRoot = null;

export function initAccordionButtons(root = document) {
    if (boundRoot === root) return;
    boundRoot = root;

    const engine = new AccordionAudioEngine();
    const pointers = new Map();
    const ringTimers = new WeakMap();

    function clearRing(btn) {
        btn.classList.remove('is-ring-push', 'is-ring-pull', 'is-playing');
    }

    function setRing(btn, direction, durationMs = null) {
        const prevTimer = ringTimers.get(btn);
        if (prevTimer) window.clearTimeout(prevTimer);

        clearRing(btn);
        btn.classList.add('is-playing', direction === 'pull' ? 'is-ring-pull' : 'is-ring-push');

        if (durationMs !== null) {
            const timer = window.setTimeout(() => clearRing(btn), durationMs);
            ringTimers.set(btn, timer);
        }
    }

    function detectDirection(btn, clientY) {
        const rect = btn.getBoundingClientRect();
        return clientY <= rect.top + rect.height / 2 ? 'push' : 'pull';
    }

    function triggerButton(btn, direction, durationSec = null) {
        const voice = btn.dataset.voice || 'treble';
        const label = direction === 'pull' ? btn.dataset.pull : btn.dataset.push;
        if (!label || label === '—') return null;

        setRing(btn, direction, durationSec !== null ? durationSec * 1000 : null);

        const isChord = voice === 'bass' && btn.dataset.kind === 'chord';
        const midis = isChord
            ? chordToMidis(label)
            : [labelToMidi(label)].filter((m) => m !== null);

        const voiceKey = `${btn.dataset.key || btn.dataset.index}-${direction}`;
        if (midis.length > 0) {
            engine.playMidis(voiceKey, midis, durationSec);
        }
        return voiceKey;
    }

    function releasePointer(pointerId) {
        const active = pointers.get(pointerId);
        if (!active) return;
        engine.stopVoice(active.voiceKey);
        clearRing(active.btn);
        pointers.delete(pointerId);
    }

    root.addEventListener('pointerdown', (event) => {
        const btn = event.target.closest('.accordion-button');
        if (!btn) return;
        event.preventDefault();

        const direction = detectDirection(btn, event.clientY);
        const voiceKey = triggerButton(btn, direction);
        if (voiceKey) {
            pointers.set(event.pointerId, { btn, direction, voiceKey });
        }
    });

    root.addEventListener('pointerup', (event) => releasePointer(event.pointerId));
    root.addEventListener('pointercancel', (event) => releasePointer(event.pointerId));
    window.addEventListener('blur', () => {
        [...pointers.keys()].forEach(releasePointer);
    });

    window.diatonicPlayer = {
        playNote(token, direction = 'push', durationMs = 450) {
            const raw = String(token).trim();
            const isQuotedChord = /^(['"]).+\1$/.test(raw);
            const targetNorm = normalizeAccidental(raw);
            const targetMidi = isQuotedChord ? null : labelToMidi(raw);

            const buttons = [...root.querySelectorAll('.accordion-button')];
            buttons.forEach((btn) => {
                const pushNorm = normalizeAccidental(btn.dataset.push);
                const pullNorm = normalizeAccidental(btn.dataset.pull);

                let matchedDir = null;
                if (isQuotedChord) {
                    if (btn.dataset.voice !== 'bass') return;
                    if (pullNorm === targetNorm && direction === 'pull') matchedDir = 'pull';
                    else if (pushNorm === targetNorm) matchedDir = 'push';
                    else if (pullNorm === targetNorm) matchedDir = 'pull';
                } else {
                    const pushMidi = labelToMidi(btn.dataset.push);
                    const pullMidi = labelToMidi(btn.dataset.pull);
                    const matchesPush = pushNorm === targetNorm || (targetMidi !== null && pushMidi === targetMidi);
                    const matchesPull = pullNorm === targetNorm || (targetMidi !== null && pullMidi === targetMidi);

                    if (matchesPull && direction === 'pull') matchedDir = 'pull';
                    else if (matchesPush) matchedDir = 'push';
                    else if (matchesPull) matchedDir = 'pull';
                }

                if (matchedDir) {
                    triggerButton(btn, matchedDir, durationMs / 1000);
                }
            });
        },
        playChord(chordLabel, direction = 'push', durationMs = 600) {
            const clean = String(chordLabel).trim().replace(/^(['"])(.*)\1$/, '$2');
            this.playNote(`"${clean}"`, direction, durationMs);
        },
    };
}

document.addEventListener('DOMContentLoaded', () => initAccordionButtons(document));
document.addEventListener('livewire:navigated', () => initAccordionButtons(document));
document.addEventListener('livewire:init', () => {
    if (window.Livewire?.hook) {
        window.Livewire.hook('morph.updated', ({ el }) => {
            if (el?.matches?.('.topology-editor, .button-bank') || el?.querySelector?.('.accordion-button')) {
                initAccordionButtons(document);
            }
        });
    }
});
