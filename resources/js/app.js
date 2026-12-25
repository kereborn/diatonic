import { registerStudioEngine } from './studio/studio-engine.js';
import './accordion-audio';

registerStudioEngine();


const NOTE_TO_SEMITONE = {
    C: 0, 'C#': 1, Db: 1,
    D: 2, 'D#': 3, Eb: 3,
    E: 4,
    F: 5, 'F#': 6, Gb: 6,
    G: 7, 'G#': 8, Ab: 8,
    A: 9, 'A#': 10, Bb: 10,
    B: 11,
};

const CHORD_INTERVALS = {
    maj: [0, 4, 7],
    m: [0, 3, 7],
    min: [0, 3, 7],
    7: [0, 4, 7, 10],
    m7: [0, 3, 7, 10],
    maj7: [0, 4, 7, 11],
    dim: [0, 3, 6],
    dim7: [0, 3, 6, 9],
    aug: [0, 4, 8],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
};

const NOTE_FREQUENCY_A4 = 440;

function stripQuotes(token) {
    const raw = String(token ?? '').trim();
    if (/^(['"]).*\1$/.test(raw)) {
        return raw.slice(1, -1).trim();
    }
    return raw;
}

function isQuotedChord(token) {
    return /^(['"]).+\1$/.test(String(token ?? '').trim());
}

function noteToMidi(note) {
    if (typeof note !== 'string' || isQuotedChord(note)) return null;
    const match = note.trim().match(/^([A-Ga-g][#b]?)(-?\d+)$/);
    if (!match) return null;
    const [, rawPitch, octaveStr] = match;
    const pitch = rawPitch[0].toUpperCase() + rawPitch.slice(1);
    const base = NOTE_TO_SEMITONE[pitch];
    if (base === undefined) return null;
    return (parseInt(octaveStr, 10) + 1) * 12 + base;
}

function chordToMidis(token) {
    const clean = stripQuotes(token);
    const match = clean.match(/^([A-Ga-g][#b]?)(maj7|m7|dim7|aug|sus[24]|7|m|maj|dim|min)?$/);
    if (!match) return [];
    const root = match[1][0].toUpperCase() + match[1].slice(1);
    const base = NOTE_TO_SEMITONE[root];
    if (base === undefined) return [];
    const intervals = CHORD_INTERVALS[match[2] || 'maj'] || CHORD_INTERVALS.maj;
    const rootMidi = 36 + base;
    return intervals.map((interval) => rootMidi + interval);
}

function midiToFrequency(midi) {
    return NOTE_FREQUENCY_A4 * (2 ** ((midi - 69) / 12));
}

let audioCtx = null;

function ensureAudioContext() {
    if (typeof window.AudioContext === 'undefined') return null;
    audioCtx ??= new window.AudioContext();
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function playFrequencies(frequencies, durationSec = 0.25) {
    const ctx = ensureAudioContext();
    if (!ctx || !frequencies.length) return;

    const startOsc = () => {
        const now = ctx.currentTime;
        const gain = ctx.createGain();
        const peak = 0.14 / frequencies.length;

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
        gain.connect(ctx.destination);

        for (const freq of frequencies) {
            const osc = ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now);
            osc.connect(gain);
            osc.start(now);
            osc.stop(now + durationSec + 0.02);
        }
    };

    if (ctx.state === 'suspended') {
        ctx.resume().then(startOsc).catch(() => {});
        return;
    }

    startOsc();
}

function playTokenPreview(token, { voice = 'treble', kind = 'note', durationSec = 0.25 } = {}) {
    if (!token || token === '—') return;

    if (kind === 'chord' || (voice === 'bass' && isQuotedChord(token))) {
        const midis = chordToMidis(token);
        if (midis.length) {
            playFrequencies(midis.map(midiToFrequency), Math.max(durationSec, 0.35));
        }
        return;
    }

    const midi = noteToMidi(token);
    if (midi !== null) {
        playFrequencies([midiToFrequency(midi)], durationSec);
    }
}

function dispatchHighlights(highlights) {
    window.dispatchEvent(new CustomEvent('studio-highlights', {
        detail: { highlights },
    }));
}

window.addEventListener('accordion-key-press', (event) => {
    const detail = event.detail || {};
    playTokenPreview(detail.note, {
        voice: detail.voice || 'treble',
        kind: detail.kind || 'note',
    });
});

window.diatonicPlayer = {
    playNote(token, direction = 'push', durationMs = 450) {
        const raw = String(token ?? '').trim();
        const chordMode = isQuotedChord(raw);
        const target = stripQuotes(raw);
        const targetMidi = chordMode ? null : noteToMidi(raw);
        const highlights = {};

        const buttons = [...document.querySelectorAll('.accordion-button')];
        for (const btn of buttons) {
            const voice = btn.dataset.voice || 'treble';
            const pushLabel = btn.dataset.push || '';
            const pullLabel = btn.dataset.pull || '';
            const key = btn.dataset.key;
            if (!key) continue;

            let matchedDir = null;

            if (chordMode) {
                if (voice !== 'bass') continue;
                const pushMatch = stripQuotes(pushLabel) === target;
                const pullMatch = stripQuotes(pullLabel) === target;
                if (pullMatch && direction === 'pull') matchedDir = 'pull';
                else if (pushMatch) matchedDir = 'push';
                else if (pullMatch) matchedDir = 'pull';
            } else {
                const pushMidi = noteToMidi(pushLabel);
                const pullMidi = noteToMidi(pullLabel);
                const pushMatch = pushLabel === target || (targetMidi !== null && pushMidi === targetMidi);
                const pullMatch = pullLabel === target || (targetMidi !== null && pullMidi === targetMidi);

                if (pullMatch && direction === 'pull') matchedDir = 'pull';
                else if (pushMatch) matchedDir = 'push';
                else if (pullMatch) matchedDir = 'pull';
            }

            if (matchedDir) {
                highlights[key] = matchedDir;
                const label = matchedDir === 'pull' ? pullLabel : pushLabel;
                const kind = chordMode || btn.dataset.kind === 'chord' ? 'chord' : 'note';
                playTokenPreview(label, { voice, kind, durationSec: durationMs / 1000 });
            }
        }

        dispatchHighlights(highlights);
        window.setTimeout(() => dispatchHighlights({}), durationMs);
    },

    playChord(chordLabel, direction = 'push', durationMs = 600) {
        const clean = stripQuotes(chordLabel);
        this.playNote(`"${clean}"`, direction, durationMs);
    },
};

window.buttonBankClient = function buttonBankClient(initial = {}) {
    return {
        direction: initial.direction || 'push',
        rankSemitones: Array.isArray(initial.rankSemitones) ? initial.rankSemitones : [0, 0, 0],
        activeKey: null,
        activeDirection: null,
        activeIndex: null,
        highlightedKeys: {},
        _onHighlights: null,

        init() {
            this._onHighlights = (event) => {
                this.highlightedKeys = event.detail?.highlights || {};
            };
            window.addEventListener('studio-highlights', this._onHighlights);
        },

        destroy() {
            if (this._onHighlights) {
                window.removeEventListener('studio-highlights', this._onHighlights);
                this._onHighlights = null;
            }
        },

        highlightClass(rank, buttonIndex, voice = 'treble') {
            const key = `${voice}-${rank}-${buttonIndex}`;
            const state = this.highlightedKeys[key];
            if (state === 'push') return 'is-push is-ring-push';
            if (state === 'pull') return 'is-pull is-ring-pull';
            if (this.activeKey === key) {
                return this.activeDirection === 'pull' ? 'is-pull is-ring-pull' : 'is-push is-ring-push';
            }
            return '';
        },

        noteLabel(rawNote, rankIndex = 0) {
            return rawNote;
        },

        press(id, rawNote = null, rankIndex = 0, options = {}) {
            const direction = options.direction || this.direction || 'push';
            const voice = options.voice || 'treble';
            const kind = options.kind || 'note';

            this.activeKey = id;
            this.activeDirection = direction;

            const note = rawNote ? this.noteLabel(rawNote, rankIndex) : null;
            window.dispatchEvent(new CustomEvent('accordion-key-press', {
                detail: { id, direction, voice, kind, note },
            }));
        },

        release() {
            this.activeKey = null;
            this.activeDirection = null;
        },
    };
};

const createButtonBankClient = (initial = {}) => ({
    direction: initial.direction || 'push',
    rankSemitones: Array.isArray(initial.rankSemitones) ? initial.rankSemitones : [0, 0, 0],
    activeKey: null,
    activeDirection: null,
    activeIndex: null,
    highlightedKeys: {},
    _onHighlights: null,

    init() {
        this._onHighlights = (event) => {
            this.highlightedKeys = event.detail?.highlights || {};
        };
        window.addEventListener('studio-highlights', this._onHighlights);
    },

    destroy() {
        if (this._onHighlights) {
            window.removeEventListener('studio-highlights', this._onHighlights);
            this._onHighlights = null;
        }
    },

    highlightClass(rank, buttonIndex, voice = 'treble') {
        const key = `${voice}-${rank}-${buttonIndex}`;
        const state = this.highlightedKeys[key];
        if (state === 'push') return 'is-push is-ring-push';
        if (state === 'pull') return 'is-pull is-ring-pull';
        if (this.activeKey === key) {
            return this.activeDirection === 'pull' ? 'is-pull is-ring-pull' : 'is-push is-ring-push';
        }
        return '';
    },

    noteLabel(rawNote, rankIndex = 0) {
        return rawNote;
    },

    press(id, rawNote = null, rankIndex = 0, options = {}) {
        const direction = options.direction || this.direction || 'push';
        const voice = options.voice || 'treble';
        const kind = options.kind || 'note';

        this.activeKey = id;
        this.activeDirection = direction;

        const note = rawNote ? this.noteLabel(rawNote, rankIndex) : null;
        window.dispatchEvent(new CustomEvent('accordion-key-press', {
            detail: { id, direction, voice, kind, note },
        }));
    },

    release() {
        this.activeKey = null;
        this.activeDirection = null;
    },
});

window.buttonBankClient = createButtonBankClient;

const registerButtonBank = () => {
    if (window.Alpine && typeof window.Alpine.data === 'function') {
        window.Alpine.data('buttonBankClient', createButtonBankClient);
    }
};

registerButtonBank();
document.addEventListener('alpine:init', registerButtonBank, { once: true });
document.addEventListener('livewire:init', registerButtonBank, { once: true });


registerStudioEngine();
