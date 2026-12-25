const NOTE_OFFSETS = {
    C: 0,
    'C#': 1,
    Db: 1,
    D: 2,
    'D#': 3,
    Eb: 3,
    E: 4,
    F: 5,
    'F#': 6,
    Gb: 6,
    G: 7,
    'G#': 8,
    Ab: 8,
    A: 9,
    'A#': 10,
    Bb: 10,
    B: 11,
};

const CHORD_INTERVALS = {
    maj: [0, 4, 7],
    min: [0, 3, 7],
    dim: [0, 3, 6],
    aug: [0, 4, 8],
    '7': [0, 4, 7, 10],
    maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
};

function noteToMidi(noteStr) {
    if (typeof noteStr !== 'string') {
        return null;
    }

    const match = noteStr.trim().match(/^([A-Ga-g][#b]?)(-?\d+)$/);
    if (!match) {
        return null;
    }

    const rawPitch = match[1];
    const pitch = rawPitch[0].toUpperCase() + rawPitch.slice(1);
    const octave = Number(match[2]);
    const offset = NOTE_OFFSETS[pitch];

    if (offset === undefined || !Number.isFinite(octave)) {
        return null;
    }

    return (octave + 1) * 12 + offset;
}

function chordToMidis(chordStr, baseOctave = 3) {
    if (typeof chordStr !== 'string') {
        return [];
    }

    const trimmed = chordStr.trim();
    const match = trimmed.match(/^([A-Ga-g][#b]?)(?:[_-]?(.+))?$/);
    if (!match) {
        return [];
    }

    const rootPitch = match[1][0].toUpperCase() + match[1].slice(1);
    const rootOffset = NOTE_OFFSETS[rootPitch];
    if (rootOffset === undefined) {
        return [];
    }

    const rawQuality = (match[2] ?? 'maj').toLowerCase();
    let intervals = CHORD_INTERVALS.maj;

    if (rawQuality === 'm' || rawQuality === 'min' || rawQuality === 'minor') {
        intervals = CHORD_INTERVALS.min;
    } else if (rawQuality in CHORD_INTERVALS) {
        intervals = CHORD_INTERVALS[rawQuality];
    }

    const rootMidi = (baseOctave + 1) * 12 + rootOffset;
    return intervals.map((interval) => rootMidi + interval);
}

function midiToFrequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

export function resolveMidis(value, meta = {}) {
    if (Array.isArray(value)) {
        return value
            .flatMap((item) => resolveMidis(item, meta))
            .filter((n) => Number.isFinite(n));
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
        return [Math.round(value)];
    }

    if (typeof value !== 'string' || value.trim() === '') {
        return [];
    }

    const trimmed = value.trim();
    const kind = meta.kind ?? (trimmed.includes('_') ? 'chord' : 'note');

    if (kind === 'chord') {
        const baseOctave = meta.group === 'bass' ? 3 : 4;
        return chordToMidis(trimmed, baseOctave);
    }

    const directMidi = noteToMidi(trimmed);
    if (directMidi !== null) {
        return [directMidi];
    }

    return chordToMidis(trimmed, meta.group === 'bass' ? 3 : 4);
}

export function createDiatonicPlayer() {
    let ctx = null;
    let seq = 0;
    const activeVoices = new Map();

    async function ensureContext() {
        if (typeof window === 'undefined') {
            return null;
        }

        if (!ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) {
                return null;
            }
            ctx = new AudioCtx();
        }

        if (ctx.state === 'suspended') {
            try {
                await ctx.resume();
            } catch {
                return null;
            }
        }

        return ctx;
    }

    function stop(voiceKey) {
        if (!voiceKey || !activeVoices.has(voiceKey)) {
            return;
        }

        const entry = activeVoices.get(voiceKey);
        activeVoices.delete(voiceKey);
        entry.stopped = true;

        if (entry.timer !== null) {
            window.clearTimeout(entry.timer);
            entry.timer = null;
        }

        if (!ctx || !entry.gainNode) {
            return;
        }

        const now = ctx.currentTime;
        const releaseSec = 0.035;

        try {
            entry.gainNode.gain.cancelScheduledValues(now);
            entry.gainNode.gain.setValueAtTime(Math.max(0.0001, entry.gainNode.gain.value), now);
            entry.gainNode.gain.exponentialRampToValueAtTime(0.0001, now + releaseSec);
        } catch {
            // Ignore audio graph state errors during teardown.
        }

        const oscs = entry.oscillators ?? [];
        window.setTimeout(() => {
            for (const osc of oscs) {
                try {
                    osc.stop();
                    osc.disconnect();
                } catch {
                    // Already stopped.
                }
            }
            try {
                entry.gainNode?.disconnect();
            } catch {
                // Already disconnected.
            }
        }, Math.ceil(releaseSec * 1000) + 15);
    }

    function stopAll() {
        const keys = Array.from(activeVoices.keys());
        for (const key of keys) {
            stop(key);
        }
    }

    function play(value, direction = 'push', meta = {}) {
        const group = meta.group ?? 'treble';
        const kind = meta.kind ?? 'note';
        const durationMs = typeof meta.durationMs === 'number' && meta.durationMs > 0
            ? meta.durationMs
            : null;

        const midis = resolveMidis(value, { group, kind });
        if (midis.length === 0) {
            return null;
        }

        const voiceKey = meta.voiceKey ?? `${group}:${kind}:${direction}:${value}:${++seq}`;
        const entry = {
            oscillators: [],
            gainNode: null,
            timer: null,
            stopped: false,
        };

        activeVoices.set(voiceKey, entry);

        void (async () => {
            const audioCtx = await ensureContext();
            if (!audioCtx || entry.stopped) {
                activeVoices.delete(voiceKey);
                return;
            }

            const now = audioCtx.currentTime;
            const gainNode = audioCtx.createGain();
            const isBass = group === 'bass';
            const peak = isBass ? 0.14 : 0.18;
            const perVoicePeak = peak / Math.max(1, Math.sqrt(midis.length));

            gainNode.gain.setValueAtTime(0.0001, now);
            gainNode.gain.exponentialRampToValueAtTime(perVoicePeak, now + 0.015);
            gainNode.connect(audioCtx.destination);

            const oscillators = midis.map((midi) => {
                const osc = audioCtx.createOscillator();
                osc.type = isBass ? 'triangle' : 'sawtooth';
                osc.frequency.setValueAtTime(midiToFrequency(midi), now);
                osc.connect(gainNode);
                osc.start(now);
                return osc;
            });

            entry.gainNode = gainNode;
            entry.oscillators = oscillators;

            if (durationMs !== null) {
                entry.timer = window.setTimeout(() => stop(voiceKey), durationMs);
            }
        })();

        return voiceKey;
    }

    return {
        play,
        stop,
        stopAll,
    };
}

export function attachGlobalPlayer() {
    if (typeof window === 'undefined') {
        return createDiatonicPlayer();
    }

    if (!window.diatonicPlayer) {
        window.diatonicPlayer = createDiatonicPlayer();
    }

    return window.diatonicPlayer;
}

function encodeVlq(value) {
    let buffer = value & 0x7f;
    const bytes = [];

    while ((value >>= 7) > 0) {
        bytes.unshift(buffer | 0x80);
        buffer = value & 0x7f;
    }

    bytes.push(buffer);
    return bytes;
}

function writeString(bytes, str) {
    for (let i = 0; i < str.length; i += 1) {
        bytes.push(str.charCodeAt(i) & 0xff);
    }
}

function writeUint32(bytes, value) {
    bytes.push(
        (value >>> 24) & 0xff,
        (value >>> 16) & 0xff,
        (value >>> 8) & 0xff,
        value & 0xff,
    );
}

function writeUint16(bytes, value) {
    bytes.push((value >>> 8) & 0xff, value & 0xff);
}

export function buildMidiBytes(events = [], bpm = 120) {
    const ppq = 480;
    const safeBpm = Math.max(30, Math.min(300, Number(bpm) || 120));
    const mpqn = Math.round(60_000_000 / safeBpm);

    const trackEvents = [];
    let currentTick = 0;

    // Tempo meta event at tick 0
    trackEvents.push({
        tick: 0,
        bytes: [
            0xff, 0x51, 0x03,
            (mpqn >>> 16) & 0xff,
            (mpqn >>> 8) & 0xff,
            mpqn & 0xff,
        ],
    });

    for (const ev of Array.isArray(events) ? events : []) {
        const beats = Number(ev?.beats) > 0 ? Number(ev.beats) : 1;
        const durationTicks = Math.max(1, Math.round(beats * ppq));
        const notes = Array.isArray(ev?.notes) ? ev.notes : [];

        for (const note of notes) {
            const group = note?.voice ?? note?.group ?? 'treble';
            const kind = note?.kind ?? 'note';
            const channel = group === 'bass' ? 1 : 0;
            const velocity = group === 'bass' ? 72 : 88;
            const rawValue = note?.note ?? note?.value ?? '';
            const midis = resolveMidis(rawValue, { group, kind });

            for (const midi of midis) {
                const clamped = Math.max(0, Math.min(127, Math.round(midi)));
                trackEvents.push({
                    tick: currentTick,
                    bytes: [0x90 | channel, clamped, velocity],
                });
                trackEvents.push({
                    tick: currentTick + durationTicks,
                    bytes: [0x80 | channel, clamped, 0],
                });
            }
        }

        currentTick += durationTicks;
    }

    trackEvents.sort((a, b) => a.tick - b.tick);

    const trackData = [];
    let lastTick = 0;

    for (const item of trackEvents) {
        const delta = Math.max(0, item.tick - lastTick);
        lastTick = item.tick;
        trackData.push(...encodeVlq(delta), ...item.bytes);
    }

    // End of track meta event
    trackData.push(0x00, 0xff, 0x2f, 0x00);

    const fileBytes = [];
    writeString(fileBytes, 'MThd');
    writeUint32(fileBytes, 6);
    writeUint16(fileBytes, 0); // Format 0
    writeUint16(fileBytes, 1); // 1 track
    writeUint16(fileBytes, ppq);

    writeString(fileBytes, 'MTrk');
    writeUint32(fileBytes, trackData.length);
    fileBytes.push(...trackData);

    return new Uint8Array(fileBytes);
}

export function downloadMidi(events = [], bpm = 120, filename = 'accordion-studio.mid') {
    if (typeof document === 'undefined') {
        return;
    }

    const bytes = buildMidiBytes(events, bpm);
    const blob = new Blob([bytes], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
