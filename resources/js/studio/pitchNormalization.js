export const ENHARMONIC_ROOTS = {
    Db: 'C#',
    Eb: 'D#',
    Gb: 'F#',
    Ab: 'G#',
    Bb: 'A#',
    'E#': 'F',
    'B#': 'C',
    Cb: 'B',
    Fb: 'E',
};

export function normalizeGroup(raw) {
    const v = String(raw ?? 'treble').trim().toLowerCase();
    if (v === 'bass' || v === 'left' || v === 'l' || v === 'chord' || v === 'chords') {
        return 'bass';
    }
    return 'treble';
}

export function normalizeDirection(raw) {
    const v = String(raw ?? 'push').trim().toLowerCase();
    if (
        v === 'pull' ||
        v === 'draw' ||
        v === 'close' ||
        v === 'open' ||
        v === 'out' ||
        v === 'in' ||
        v === '-'
    ) {
        return 'pull';
    }
    return 'push';
}

export function normalizePitchToken(pitch) {
    if (typeof pitch !== 'string') {
        return '';
    }
    const trimmed = pitch
        .replace(/\u266f/g, '#')
        .replace(/\u266d/g, 'b')
        .trim();
    if (!trimmed) {
        return '';
    }
    const match = trimmed.match(/^([A-Ga-g])([#b]?)(-?\d+)$/);
    if (!match) {
        return trimmed;
    }
    const root = `${match[1].toUpperCase()}${match[2]}`;
    const normalizedRoot = ENHARMONIC_ROOTS[root] ?? root;
    return `${normalizedRoot}${match[3]}`;
}

export function parseRatioToken(token) {
    if (typeof token !== 'string') {
        return null;
    }
    const m = token.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    if (!m) {
        return null;
    }
    const num = Number(m[1]);
    const den = Number(m[2]);
    return Number.isFinite(num) && Number.isFinite(den) && den > 0 ? num / den : null;
}

export function parseBeatValue(raw, fallback = 1) {
    if (typeof raw === 'number') {
        return Number.isFinite(raw) && raw > 0 ? raw : fallback;
    }
    if (typeof raw === 'string') {
        const ratio = parseRatioToken(raw);
        if (ratio !== null) {
            return ratio;
        }
        const num = Number(raw.trim());
        return Number.isFinite(num) && num > 0 ? num : fallback;
    }
    return fallback;
}
