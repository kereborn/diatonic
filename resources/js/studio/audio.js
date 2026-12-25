const NOTE_SEMITONES = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
};

const CHORD_INTERVALS = {
    maj: [0, 4, 7],
    min: [0, 3, 7],
    m: [0, 3, 7],
    '7': [0, 4, 7, 10],
    dim: [0, 3, 6],
    aug: [0, 4, 8],
};

export function noteToMidi(input) {
    if (typeof input === 'number' && Number.isFinite(input)) {
        return Math.max(0, Math.min(127, Math.round(input)));
    }
    const raw = String(input ?? '').trim();
    const match = raw.match(/^([A-Ga-g])([#b]?)(-?\d)$/);
    if (!match) {
        return null;
    }
    const [, letter, accidental, octaveStr] = match;
    const base = NOTE_SEMITONES[letter.toUpperCase()];
    const acc = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
    const octave = parseInt(octaveStr, 10);
    return (octave + 1) * 12 + base + acc;
}

export function chordToMidis(input, defaultOctave = 3) {
    const raw = String(input ?? '').trim();
    const match = raw.match(/^([A-Ga-g])([#b]?)(?:[_\s-]?(maj|min|m|7|dim|aug))?$/i);
    if (!match) {
        const single = noteToMidi(raw);
        return single === null ? [] : [single];
    }
    const [, letter, accidental, qualityRaw] = match;
    const base = NOTE_SEMITONES[letter.toUpperCase()];
    const acc = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
    const rootMidi = (defaultOctave + 1) * 12 + base + acc;
    const quality = (qualityRaw ?? 'maj').toLowerCase();
    const intervals = CHORD_INTERVALS[quality] ?? CHORD_INTERVALS.maj;
    return intervals.map((i) => Math.max(0, Math.min(127, rootMidi + i)));
}

export function resolveMidis(value, { group = 'treble', kind = 'note' } = {}) {
    if (group === 'bass' && kind === 'chord') {
        return chordToMidis(value, 3);
    }
    const single = noteToMidi(value);
    if (single !== null) {
        return [single];
    }
    return chordToMidis(value, group === 'bass' ? 2 : 4);
}

export function midiToFrequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

function writeVlq(value) {
    let buffer = value & 0x7f;
    const bytes = [];
    while ((value >>= 7) > 0) {
        buffer <<= 8;
        buffer |= (value & 0x7f) | 0x80;
    }
    while (true) {
        bytes.push(buffer & 0xff);
        if (buffer & 0x80) {
            buffer >>= 8;
        } else {
            break;
        }
    }
    return bytes;
}

export function buildMidiBytes(events = [], bpm = 120) {
    const ppq = 480;
    const safeBpm = Math.max(30, Math.min(300, Number(bpm) || 120));
    const mpqn = Math.round(60_000_000 / safeBpm);

    const track = [];
    // Tempo meta event
    track.push(0x00, 0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff);

    for (const ev of events) {
        const notes = Array.isArray(ev?.notes) ? ev.notes : [];
        const maxNoteBeats = notes.reduce((m, n) => Math.max(m, Number(n?.beats) || 0), 0);
        const beats = Number(ev?.beats ?? ev?.durationBeats ?? (maxNoteBeats > 0 ? maxNoteBeats : null) ?? ev?.duration ?? ev?.length ?? 1);
        const ticks = Math.max(60, Math.round(beats * ppq));

        const midis = [];
        for (const n of notes) {
            const resolved = resolveMidis(n.note ?? n.value ?? '', {
                group: n.voice ?? n.group ?? 'treble',
                kind: n.kind ?? 'note',
            });
            for (const m of resolved) {
                midis.push(m);
            }
        }

        if (midis.length === 0) {
            track.push(...writeVlq(ticks), 0xff, 0x01, 0x00);
            continue;
        }

        midis.forEach((m, idx) => {
            track.push(...writeVlq(idx === 0 ? 0 : 0), 0x90, m, 96);
        });
        midis.forEach((m, idx) => {
            track.push(...writeVlq(idx === 0 ? ticks : 0), 0x80, m, 0);
        });
    }

    // End of track
    track.push(0x00, 0xff, 0x2f, 0x00);

    const header = [
        0x4d, 0x54, 0x68, 0x64, // MThd
        0x00, 0x00, 0x00, 0x06, // length 6
        0x00, 0x00,             // format 0
        0x00, 0x01,             // 1 track
        (ppq >> 8) & 0xff, ppq & 0xff,
    ];

    const len = track.length;
    const trackHeader = [
        0x4d, 0x54, 0x72, 0x6b, // MTrk
        (len >> 24) & 0xff,
        (len >> 16) & 0xff,
        (len >> 8) & 0xff,
        len & 0xff,
    ];

    return new Uint8Array([...header, ...trackHeader, ...track]);
}

export function downloadMidi(events, bpm, filename = 'accordion-studio.mid') {
    const bytes = buildMidiBytes(events, bpm);
    const blob = new Blob([bytes], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

export function createDiatonicPlayer() {
    let ctx = null;
    const activeVoices = new Map();
    let seq = 0;

    function ensureContext() {
        if (!ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) {
                return null;
            }
            ctx = new AudioCtx();
        }
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        return ctx;
    }

    function play(value, direction = 'push', meta = {}) {
        const audioCtx = ensureContext();
        if (!audioCtx) {
            return null;
        }

        const group = meta.group ?? 'treble';
        const kind = meta.kind ?? 'note';
        const durationMs = typeof meta.durationMs === 'number' ? meta.durationMs : null;
        const midis = resolveMidis(value, { group, kind });
        if (midis.length === 0) {
            return null;
        }

        const now = audioCtx.currentTime;
        const voiceKey = `${group}:${kind}:${direction}:${value}:${++seq}`;
        const gainNode = audioCtx.createGain();
        const peak = group === 'bass' ? 0.14 : 0.18;
        const perVoicePeak = peak / Math.max(1, Math.sqrt(midis.length));

        gainNode.gain.setValueAtTime(0.0001, now);
        gainNode.gain.exponentialRampToValueAtTime(perVoicePeak, now + 0.015);
        gainNode.connect(audioCtx.destination);

        const oscillators = midis.map((midi) => {
            const osc = audioCtx.createOscillator();
            osc.type = group === 'bass' ? 'triangle' : 'sawtooth';
            osc.frequency.setValueAtTime(midiToFrequency(midi), now);
            osc.connect(gainNode);
            osc.start(now);
            return osc;
        });

        let timer = null;
        if (durationMs && durationMs > 0) {
            timer = window.setTimeout(() => stop(voiceKey), durationMs);
        }

        activeVoices.set(voiceKey, { oscillators, gainNode, timer });
        return voiceKey;
    }

    function stop(voiceKey) {
        if (!voiceKey) {
            return;
        }
        const voice = activeVoices.get(voiceKey);
        if (!voice) {
            return;
        }
        activeVoices.delete(voiceKey);

        if (voice.timer) {
            window.clearTimeout(voice.timer);
        }

        const audioCtx = ctx;
        if (!audioCtx) {
            return;
        }
        const now = audioCtx.currentTime;
        voice.gainNode.gain.cancelScheduledValues(now);
        voice.gainNode.gain.setTargetAtTime(0.0001, now, 0.025);

        window.setTimeout(() => {
            for (const osc of voice.oscillators) {
                try {
                    osc.stop();
                    osc.disconnect();
                } catch {
                    // already stopped
                }
            }
            try {
                voice.gainNode.disconnect();
            } catch {
                // already disconnected
            }
        }, 120);
    }

    function stopAll() {
        for (const voiceKey of Array.from(activeVoices.keys())) {
            stop(voiceKey);
        }
    }

    return { play, stop, stopAll, buildMidiBytes, downloadMidi };
}

export function attachGlobalPlayer() {
    if (!window.diatonicPlayer) {
        window.diatonicPlayer = createDiatonicPlayer();
    }
    return window.diatonicPlayer;
}
