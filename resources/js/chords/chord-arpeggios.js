const ROOT_SEMITONES = {
    C: 0, 'C#': 1, DB: 1,
    D: 2, 'D#': 3, EB: 3,
    E: 4, FB: 4, 'E#': 5,
    F: 5, 'F#': 6, GB: 6,
    G: 7, 'G#': 8, AB: 8,
    A: 9, 'A#': 10, BB: 10,
    B: 11, CB: 11, 'B#': 0,
};

const SHARP_NAMES = ['C', '^C', 'D', '^D', 'E', 'F', '^F', 'G', '^G', 'A', '^A', 'B'];
const FLAT_NAMES = ['C', '_D', 'D', '_E', 'E', 'F', '_G', 'G', '_A', 'A', '_B', 'B'];

export const CHORD_VARIANTS = [
    { id: 'maj', label: 'Maj', symbol: '', intervals: [0, 4, 7, 12] },
    { id: 'min', label: 'Min', symbol: 'm', intervals: [0, 3, 7, 12] },
    { id: '7', label: '7', symbol: '7', intervals: [0, 4, 7, 10] },
    { id: 'maj7', label: 'Maj7', symbol: 'maj7', intervals: [0, 4, 7, 11] },
    { id: 'm7', label: 'm7', symbol: 'm7', intervals: [0, 3, 7, 10] },
    { id: 'dim', label: 'Dim', symbol: 'dim', intervals: [0, 3, 6, 12] },
    { id: 'aug', label: 'Aug', symbol: 'aug', intervals: [0, 4, 8, 12] },
    { id: 'sus2', label: 'Sus2', symbol: 'sus2', intervals: [0, 2, 7, 12] },
    { id: 'sus4', label: 'Sus4', symbol: 'sus4', intervals: [0, 5, 7, 12] },
    { id: '6', label: '6', symbol: '6', intervals: [0, 4, 7, 9] },
    { id: 'm6', label: 'm6', symbol: 'm6', intervals: [0, 3, 7, 9] },
    { id: 'add9', label: 'Add9', symbol: 'add9', intervals: [0, 4, 7, 14] },
];

export function normalizeRoot(letter, accidental = '') {
    const base = String(letter || '').trim().toUpperCase();
    if (!/^[A-G]$/.test(base)) return null;

    const acc = String(accidental || '').trim();
    const pref = acc === 'b' ? 'flat' : 'sharp';
    const lookupKey = acc === '#' ? `${base}#` : acc === 'b' ? `${base}B` : base;
    const semitone = ROOT_SEMITONES[lookupKey];
    if (semitone === undefined) return null;

    const display = acc === '#' ? `${base}#` : acc === 'b' ? `${base}b` : base;
    return { base, acc, display, semitone, pref };
}

function midiToAbcNote(midi, pref) {
    const pc = ((midi % 12) + 12) % 12;
    const names = pref === 'flat' ? FLAT_NAMES : SHARP_NAMES;
    const raw = names[pc];

    let accidental = '';
    let letter = raw;
    if (raw.startsWith('^') || raw.startsWith('_')) {
        accidental = raw[0];
        letter = raw[1];
    }

    const octave = Math.floor(midi / 12) - 1;
    if (octave <= 3) {
        return `${accidental}${letter}${','.repeat(Math.max(0, 4 - octave))}`;
    }
    if (octave === 4) {
        return `${accidental}${letter}`;
    }
    return `${accidental}${letter.toLowerCase()}${"'".repeat(octave - 5)}`;
}

function midiToScientific(midi) {
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const pc = ((midi % 12) + 12) % 12;
    const oct = Math.floor(midi / 12) - 1;
    return `${names[pc]}${oct}`;
}

export function buildChordArpeggioAbc(letter, accidental = '', keySig = 'C') {
    const root = normalizeRoot(letter, accidental);
    if (!root) return null;

    const baseMidi = 60 + root.semitone;
    const bars = [];
    const events = [];
    let timeBeats = 0;

    for (const variant of CHORD_VARIANTS) {
        const symbol = `${root.display}${variant.symbol}`;
        const notesMidi = variant.intervals.map((semi) => baseMidi + semi);

        const up = notesMidi;
        const down = [...notesMidi].reverse();
        const upDown = [...up, ...down.slice(1, -1)];
        const broken = notesMidi.length >= 4
            ? [notesMidi[0], notesMidi[2], notesMidi[1], notesMidi[3]]
            : up;

        const patterns = [up, down, upDown, broken];
        const barTokens = patterns.map((seq, idx) => {
            const prefix = idx === 0 ? `"${symbol}" ` : '';
            const abcNotes = seq.map((m) => midiToAbcNote(m, root.pref)).join(' ');
            for (const m of seq) {
                events.push({
                    notes: [midiToScientific(m)],
                    beats: 0.5,
                    time: timeBeats,
                });
                timeBeats += 0.5;
            }
            return `${prefix}${abcNotes}`;
        });

        bars.push(`${barTokens.join(' | ')} |`);
    }

    const abc = [
        'X:1',
        `T:${root.display} Chord Arpeggios`,
        'M:4/4',
        'L:1/8',
        `K:${keySig}`,
        ...bars,
    ].join('\n');

    return {
        chord: root.display,
        abc,
        events,
    };
}
