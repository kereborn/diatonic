const MIDI_TO_ABC = {
    59: 'B,', 60: 'C', 61: '^C', 62: 'D', 63: '^D', 64: 'E', 65: 'F',
    66: '^F', 67: 'G', 68: '^G', 69: 'A', 70: '^A', 71: 'B', 72: 'c',
    73: '^c', 74: 'd', 75: '^d', 76: 'e', 77: 'f', 78: '^f', 79: 'g',
    80: '^g', 81: 'a', 82: '^a', 83: 'b', 84: "c'", 85: "^c'", 86: "d'",
};

const NOTE_SEMITONES = {
    C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
    'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

function pitchToMidi(pitch) {
    const m = String(pitch || '').trim().match(/^([A-G][#b]?)(-?\d+)$/);
    if (!m) return null;
    const semi = NOTE_SEMITONES[m[1]];
    if (semi === undefined) return null;
    return (Number(m[2]) + 1) * 12 + semi;
}

function beatsToLengthSuffix(beats) {
    const b = Number(beats);
    if (!Number.isFinite(b) || b <= 0) return '';
    if (Math.abs(b - 0.5) < 0.05) return '/2';
    if (Math.abs(b - 0.25) < 0.05) return '/4';
    if (Math.abs(b - 1.5) < 0.05) return '3';
    if (Math.abs(b - 2) < 0.05) return '2';
    if (Math.abs(b - 3) < 0.05) return '3';
    if (Math.abs(b - 4) < 0.05) return '4';
    return '';
}

export function eventsToSeekAbc(events = [], meter = '3/4', key = 'C') {
    if (!Array.isArray(events) || events.length === 0) return '';

    const tokens = events.map((ev) => {
        const suffix = beatsToLengthSuffix(ev?.beats ?? 1);
        const notes = Array.isArray(ev?.notes) ? ev.notes : [];
        const firstPitch = notes[0]?.note ?? ev?.note ?? '';
        const midi = pitchToMidi(firstPitch);
        const abcNote = midi !== null ? (MIDI_TO_ABC[midi] ?? 'C') : 'z';

        if (notes.length > 1) {
            const chordNotes = notes
                .map((n) => MIDI_TO_ABC[pitchToMidi(n?.note)] ?? 'C')
                .join('');
            return `[${chordNotes}]${suffix}`;
        }

        return `${abcNote}${suffix}`;
    });

    return [
        'X:99',
        `M:${meter}`,
        'L:1/4',
        `K:${key}`,
        tokens.join(' '),
    ].join('\n');
}
