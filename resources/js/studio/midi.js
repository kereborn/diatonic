const PITCH_MAP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToMidi(note) {
    if (typeof note !== 'string') return null;
    const cleaned = note.trim().replace(/\/[\d/]*$/, '');
    if (!cleaned || cleaned === '—') return null;

    const sci = cleaned.match(/^([A-Ga-g])([#b♯♭]?)(-?\d+)$/);
    if (sci) {
        const letter = sci[1].toUpperCase();
        const acc = sci[2] === '#' || sci[2] === '♯' ? 1
            : sci[2] === 'b' || sci[2] === '♭' ? -1
                : 0;
        return (parseInt(sci[3], 10) + 1) * 12 + PITCH_MAP[letter] + acc;
    }

    const abc = cleaned.match(/^(\^{1,2}|_{1,2}|=)?([A-Ga-g])([,']*)$/);
    if (abc) {
        const accMap = { '^': 1, '^^': 2, '_': -1, '__': -2, '=': 0 };
        const acc = accMap[abc[1]] ?? 0;
        const isLower = abc[2] === abc[2].toLowerCase();
        let octave = isLower ? 5 : 4;
        for (const ch of abc[3]) {
            octave += ch === "'" ? 1 : -1;
        }
        return (octave + 1) * 12 + PITCH_MAP[abc[2].toUpperCase()] + acc;
    }

    return null;
}

export function chordLabelToMidis(label, baseOctave = 2) {
    if (typeof label !== 'string') return [];
    const cleaned = label.trim();
    const match = cleaned.match(/^([A-G])([#b]?)\s*(.*)$/i);
    if (!match) return [];

    const rootLetter = match[1].toUpperCase();
    const acc = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
    const suffix = (match[3] || '').trim().toLowerCase();

    const rootMidi = (baseOctave + 1) * 12 + PITCH_MAP[rootLetter] + acc;
    if (rootMidi < 0 || rootMidi > 127) return [];

    if (!suffix) {
        return [rootMidi];
    }

    const intervals = CHORD_INTERVALS[suffix] ?? CHORD_INTERVALS[''];
    return intervals
        .map((semi) => rootMidi + semi)
        .filter((m) => Number.isInteger(m) && m >= 0 && m <= 127);
}

export function parseBassLabelToMidis(label) {
    if (typeof label !== 'string') return [];
    const trimmed = label.trim();
    if (!trimmed || trimmed === '—') return [];

    const single = noteToMidi(trimmed);
    if (single !== null) return [single];

    const normalized = trimmed
        .replace(/\bmaj\b/i, 'major')
        .replace(/\bmin\b/i, 'minor');

    const rootOnly = normalized.match(/^([A-G][#b]?)$/i);
    if (rootOnly) {
        const root = chordLabelToMidis(rootOnly[1], 2);
        const fifth = chordLabelToMidis(rootOnly[1], 3);
        return [...new Set([...root, ...fifth])];
    }

    return chordLabelToMidis(normalized, 2);
}

export function expandEventMidis(ev) {
    const out = [];
    for (const n of ev.notes || []) {
        if (Number.isInteger(n?.midi) && n.midi >= 0 && n.midi <= 127) {
            out.push(n.midi);
            continue;
        }

        const raw = typeof n === 'string' ? n : (n?.note ?? n?.chord ?? n?.label ?? null);
        if (typeof raw !== 'string') continue;

        if (n?.voice === 'bass') {
            out.push(...parseBassLabelToMidis(raw));
            continue;
        }

        const singleMidi = noteToMidi(raw);
        if (singleMidi !== null) {
            out.push(singleMidi);
            continue;
        }

        out.push(...chordLabelToMidis(raw, 3));
    }

    return [...new Set(out)];
}

export function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

function encodeVarLen(value) {
    const bytes = [value & 0x7f];
    let v = value >> 7;
    while (v > 0) {
        bytes.unshift((v & 0x7f) | 0x80);
        v >>= 7;
    }
    return bytes;
}

export function buildMidiBytes(events, bpm = 110) {
    const ppq = 480;
    const tempo = Math.round(60_000_000 / Math.max(40, Math.min(240, bpm)));
    const track = [
        0x00, 0xff, 0x51, 0x03,
        (tempo >> 16) & 0xff, (tempo >> 8) & 0xff, tempo & 0xff,
    ];

    for (const ev of events) {
        const delta = Math.max(1, Math.round((ev.beats || 1) * ppq));
        const midis = expandEventMidis(ev);

        if (midis.length === 0) {
            track.push(...encodeVarLen(delta), 0xff, 0x01, 0x00);
            continue;
        }

        midis.forEach((m, i) => {
            track.push(...encodeVarLen(i === 0 ? delta : 0), 0x90, m, 0x64);
        });

        const gate = Math.max(60, Math.min(delta - 1, Math.round(delta * 0.85)));
        const tail = Math.max(0, delta - gate);
        midis.forEach((m, i) => {
            track.push(...encodeVarLen(i === 0 ? gate : 0), 0x80, m, 0x00);
        });

        if (tail > 0) {
            track.push(...encodeVarLen(tail), 0xff, 0x01, 0x00);
        }
    }

    track.push(0x00, 0xff, 0x2f, 0x00);

    const header = [
        0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06,
        0x00, 0x00, 0x00, 0x01,
        (ppq >> 8) & 0xff, ppq & 0xff,
    ];
    const len = track.length;
    const trackHeader = [
        0x4d, 0x54, 0x72, 0x6b,
        (len >> 24) & 0xff, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff,
    ];

    return new Uint8Array([...header, ...trackHeader, ...track]);
}
