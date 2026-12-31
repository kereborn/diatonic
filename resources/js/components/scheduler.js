import { buildTimelineOffsets } from '../studio/timeline.js';

export function resolveEventPayload(ev, index, resolveKeys) {
    const notes = Array.isArray(ev?.notes) ? ev.notes : [];
    const highlights = {};
    const voiceSpecs = [];

    notes.forEach((note, nIdx) => {
        const coupled = resolveKeys({
            ...note,
            direction: note?.direction ?? note?.bellows ?? ev?.direction ?? ev?.bellows,
        });
        for (const key of coupled.keys) {
            highlights[key] = coupled.dir;
        }
        if (coupled.value) {
            voiceSpecs.push({
                id: `${index}:${nIdx}:${coupled.keys[0] ?? coupled.group}`,
                value: coupled.value,
                direction: coupled.dir,
                group: coupled.group,
                kind: coupled.kind,
            });
        }
    });

    return { notes, highlights, voiceSpecs };
}

export function createScheduler({ getBpm, onEvent, onStop }) {
    let timer = null;
    let offsets = [];
    let startPerf = 0;
    let startBeat = 0;
    let active = false;

    const clearTimer = () => {
        if (timer !== null) {
            window.clearTimeout(timer);
            timer = null;
        }
    };

    const rebuildOffsets = (events) => {
        offsets = buildTimelineOffsets(events);
        return offsets;
    };

    const scheduleAt = (events, index) => {
        if (!active || index >= events.length) {
            stop();
            onStop();
            return;
        }

        if (offsets.length !== events.length) {
            rebuildOffsets(events);
        }

        const ev = events[index];
        const slot = offsets[index] ?? { startBeat: 0, beats: 1, endBeat: 1 };
        const msPerBeat = 60_000 / getBpm();
        const stepMs = Math.max(40, slot.beats * msPerBeat);
        const gateMs = ev?.tie ? Math.round(stepMs) : Math.max(40, Math.round(stepMs * 0.88));

        onEvent({ index, ev, gateMs });

        const nextSlot = offsets[index + 1];
        const targetBeat = nextSlot ? nextSlot.startBeat : slot.endBeat;
        const targetElapsedMs = (targetBeat - startBeat) * msPerBeat;
        const delayMs = Math.max(0, targetElapsedMs - (performance.now() - startPerf));

        timer = window.setTimeout(() => scheduleAt(events, index + 1), delayMs);
    };

    const start = (events, startIdx = 0) => {
        rebuildOffsets(events);
        clearTimer();
        active = true;
        startPerf = performance.now();
        startBeat = offsets[startIdx]?.startBeat ?? 0;
        scheduleAt(events, startIdx);
    };

    const stop = () => {
        clearTimer();
        active = false;
        startPerf = 0;
        startBeat = 0;
    };

    const reanchor = (index) => {
        if (!active || index < 0) {
            return;
        }
        startPerf = performance.now();
        startBeat = offsets[index]?.startBeat ?? 0;
    };

    return { start, stop, clearTimer, rebuildOffsets, reanchor };
}
