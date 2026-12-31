import { parseBeatValue } from '../components/pitchNormalization.js';

export function resolveEventBeats(ev) {
    if (!ev || typeof ev !== 'object') {
        return 1;
    }
    const mult = parseBeatValue(ev.tupletMultiplier ?? ev.tuplet?.multiplier, 1);
    const notes = Array.isArray(ev.notes) ? ev.notes : [];
    const maxNoteBeats = notes.reduce((m, n) => {
        const b = parseBeatValue(n?.beats, 0);
        return Math.max(m, b);
    }, 0);

    const rawCandidate = ev.beats
        ?? ev.durationBeats
        ?? (maxNoteBeats > 0 ? maxNoteBeats : null)
        ?? ev.duration
        ?? ev.length
        ?? 1;

    const baseBeats = parseBeatValue(rawCandidate, 1);
    return ev.beats !== undefined || ev.durationBeats !== undefined
        ? baseBeats
        : baseBeats * mult;
}

export function buildTimelineOffsets(events = []) {
    const offsets = [];
    let cursor = 0;

    for (let i = 0; i < events.length; i++) {
        const beats = resolveEventBeats(events[i]);
        offsets.push({ startBeat: cursor, beats, endBeat: cursor + beats });
        cursor += beats;
    }

    return offsets;
}
