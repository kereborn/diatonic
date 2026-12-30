const KEY_ACCIDENTALS = {
    C: {},
    G: { F: '#' },
    D: { F: '#', C: '#' },
    A: { F: '#', C: '#', G: '#' },
    E: { F: '#', C: '#', G: '#', D: '#' },
    B: { F: '#', C: '#', G: '#', D: '#', A: '#' },
    'F#': { F: '#', C: '#', G: '#', D: '#', A: '#', E: '#' },
    'C#': { F: '#', C: '#', G: '#', D: '#', A: '#', E: '#', B: '#' },
    F: { B: 'b' },
    Bb: { B: 'b', E: 'b' },
    Eb: { B: 'b', E: 'b', A: 'b' },
    Ab: { B: 'b', E: 'b', A: 'b', D: 'b' },
    Db: { B: 'b', E: 'b', A: 'b', D: 'b', G: 'b' },
    Gb: { B: 'b', E: 'b', A: 'b', D: 'b', G: 'b', C: 'b' },
    Cb: { B: 'b', E: 'b', A: 'b', D: 'b', G: 'b', C: 'b', F: 'b' },
};

const ENHARMONIC_MAP = {
    'C#': 'DB', DB: 'C#',
    'D#': 'EB', EB: 'D#',
    'F#': 'GB', GB: 'F#',
    'G#': 'AB', AB: 'G#',
    'A#': 'BB', BB: 'A#',
};

export const ROW_STYLE_SETS = {
    superscript: ['', '²', '³', '⁴'],
    primes: ['', '′', '″', '‴'],
};

function resolveButtonRow(buttonRowMap, pitch) {
    if (!buttonRowMap || !pitch) return null;

    const upper = String(pitch).trim().toUpperCase();
    if (buttonRowMap[upper]) return buttonRowMap[upper];

    const match = upper.match(/^([A-G][#B]?)(-?\d+)$/);
    if (!match) return null;

    const [, note, oct] = match;
    const altNote = ENHARMONIC_MAP[note];
    if (altNote && buttonRowMap[`${altNote}${oct}`]) {
        return buttonRowMap[`${altNote}${oct}`];
    }

    return buttonRowMap[note] ?? null;
}

function formatButtonCodeAsRowTicks(code, rowStyle = 'primes') {
    if (!code) return '*';
    const match = String(code).trim().match(/^(\d+)R(\d+)$/i);
    if (!match) return code;

    const buttonNr = match[1];
    const rowNum = Math.max(1, Number(match[2]));
    const set = ROW_STYLE_SETS[rowStyle] ?? ROW_STYLE_SETS.primes;
    const suffix = set[rowNum - 1] ?? `^${rowNum}`;
    return `${buttonNr}${suffix}`;
}

function normalizeChordKey(raw) {
    return String(raw ?? '').trim().toUpperCase();
}

function resolveChordDirection(chordSymbol, chordDirectionMap = {}, fallback = 'push') {
    const key = normalizeChordKey(chordSymbol);
    if (key && chordDirectionMap && Object.prototype.hasOwnProperty.call(chordDirectionMap, key)) {
        return chordDirectionMap[key] === 'pull' ? 'pull' : 'push';
    }
    const rootMatch = key.match(/^([A-G][#B]?)/);
    if (rootMatch && chordDirectionMap && Object.prototype.hasOwnProperty.call(chordDirectionMap, rootMatch[1])) {
        return chordDirectionMap[rootMatch[1]] === 'pull' ? 'pull' : 'push';
    }
    return fallback === 'pull' ? 'pull' : 'push';
}

function parseKeyMap(abc) {
    const match = abc.match(/^K:\s*([A-G][#b]?)/m);
    return match ? { ...(KEY_ACCIDENTALS[match[1]] ?? {}) } : {};
}

function tokenizeStaff(line, keyAcc) {
    const barAcc = { ...keyAcc };
    const tokens = [];
    let pendingChord = null;

    const cleaned = line
        .replace(/"([^"]*)"/g, (_m, chord) => {
            pendingChord = chord;
            return ' \u0000 ';
        })
        .replace(/\[[A-Za-z]:[^\]]*\]/g, ' ')
        .replace(/\(\d+(?::\d+)*\s*/g, ' ')
        .replace(/[()]/g, ' ');

    const re = /(\u0000|\|:{0,2}|:{1,2}\|?|\]\||([=^_]{1,2})?([A-Ga-g])([,']*)(?:\d*(?:\/\d*)?)?-?|z\d*(?:\/\d*)?)/g;
    let m;

    while ((m = re.exec(cleaned)) !== null) {
        const chunk = m[0];

        if (chunk === '\u0000') {
            tokens.push({ kind: 'chord', chord: pendingChord });
            pendingChord = null;
            continue;
        }

        if (chunk.startsWith('|') || chunk.startsWith(':') || chunk.startsWith(']')) {
            Object.assign(barAcc, keyAcc);
            continue;
        }

        if (/^z/i.test(chunk)) {
            tokens.push({ kind: 'rest' });
            continue;
        }

        const noteMatch = chunk.match(/^([=^_]{1,2})?([A-Ga-g])([,']*)(?:\d*(?:\/\d*)?)?(-?)$/);
        if (!noteMatch) {
            continue;
        }

        const [, rawAcc, letter, octMods] = noteMatch;
        const base = letter.toUpperCase();

        let acc = '';
        if (rawAcc === '^^') acc = '##';
        else if (rawAcc === '__') acc = 'bb';
        else if (rawAcc === '^') acc = '#';
        else if (rawAcc === '_') acc = 'b';
        else if (rawAcc === '=') acc = '';
        else acc = barAcc[base] ?? '';

        if (rawAcc) {
            barAcc[base] = acc;
        }

        let octave = letter === letter.toLowerCase() ? 5 : 4;
        for (const ch of octMods || '') {
            if (ch === "'") octave += 1;
            if (ch === ',') octave -= 1;
        }

        tokens.push({
            kind: 'note',
            label: `${base}${acc}`,
            pitch: `${base}${acc}${octave}`.toUpperCase(),
        });
    }

    return tokens;
}

export function applyWTablature(
    abc,
    buttonRowMap = {},
    {
        showNotes = true,
        showButtonRows = true,
        showPullButtons = false,
        mergedPushPull = false,
        pullButtonRowMap = {},
        chordDirectionMap = {},
        defaultDirection = 'push',
        preserveLyrics = true,
        rowStyle = 'primes',
    } = {},
) {
    const keyAcc = parseKeyMap(abc);
    const lines = abc.split(/\r?\n/);
    const out = [];
    let inHeader = true;
    let pendingLyrics = [];
    let activeChordDir = defaultDirection === 'pull' ? 'pull' : 'push';

    const flushLyrics = () => {
        if (preserveLyrics && pendingLyrics.length > 0) {
            out.push(...pendingLyrics);
        }
        pendingLyrics = [];
    };

    for (const line of lines) {
        const trimmed = line.trim();

        if (/^w:/i.test(trimmed)) {
            pendingLyrics.push(line);
            continue;
        }

        flushLyrics();
        out.push(line);

        if (/^K:/i.test(trimmed)) {
            inHeader = false;
            continue;
        }

        if (inHeader || trimmed === '' || /^[A-Za-z]:/.test(trimmed) || /^%/.test(trimmed)) {
            continue;
        }

        const tokens = tokenizeStaff(line, keyAcc);
        const noteTokens = tokens.filter((t) => t.kind !== 'chord');
        if (noteTokens.length === 0) {
            continue;
        }

        if (showNotes) {
            out.push(`w: ${noteTokens.map((t) => (t.kind === 'rest' ? '*' : t.label)).join(' ')}`);
        }

        if (mergedPushPull) {
            const mergedCodes = [];
            const pushMarks = [];
            let hasAnyPush = false;
            let pendingChord = null;

            for (const t of tokens) {
                if (t.kind === 'chord') {
                    pendingChord = t.chord;
                    continue;
                }

                if (pendingChord) {
                    activeChordDir = resolveChordDirection(
                        pendingChord,
                        chordDirectionMap,
                        defaultDirection,
                    );
                    pendingChord = null;
                }

                if (t.kind === 'rest') {
                    mergedCodes.push('*');
                    pushMarks.push('*');
                    continue;
                }

                const pushCode = resolveButtonRow(buttonRowMap, t.pitch);
                const pullCode = resolveButtonRow(pullButtonRowMap, t.pitch);

                const pickPush = () => {
                    mergedCodes.push(formatButtonCodeAsRowTicks(pushCode, rowStyle));
                    pushMarks.push('——');
                    hasAnyPush = true;
                };
                const pickPull = () => {
                    mergedCodes.push(formatButtonCodeAsRowTicks(pullCode, rowStyle));
                    pushMarks.push('*');
                };

                if (activeChordDir === 'pull') {
                    if (pullCode) pickPull();
                    else if (pushCode) pickPush();
                    else {
                        mergedCodes.push('*');
                        pushMarks.push('*');
                    }
                } else if (pushCode) {
                    pickPush();
                } else if (pullCode) {
                    pickPull();
                } else {
                    mergedCodes.push('*');
                    pushMarks.push('*');
                }
            }

            out.push(`w: ${mergedCodes.join(' ')}`);
            if (hasAnyPush) {
                out.push(`w: ${pushMarks.join(' ')}`);
            }
        } else {
            if (showButtonRows) {
                out.push(
                    `w: ${noteTokens
                        .map((t) => (t.kind === 'rest' ? '*' : formatButtonCodeAsRowTicks(resolveButtonRow(buttonRowMap, t.pitch), rowStyle)))
                        .join(' ')}`,
                );
            }

            if (showPullButtons) {
                out.push(
                    `w: ${noteTokens
                        .map((t) => (t.kind === 'rest' ? '*' : formatButtonCodeAsRowTicks(resolveButtonRow(pullButtonRowMap, t.pitch), rowStyle)))
                        .join(' ')}`,
                );
            }
        }
    }

    flushLyrics();

    return out.join('\n');
}
