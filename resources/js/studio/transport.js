import { createScheduler, resolveEventPayload } from '../components/scheduler.js';
import { emitStudioEvent } from '../components/events.js';

export function createTransport(engine, player, getSheet) {
    let scheduler = null;
    let loopTimer = null;

    const clearLoopTimer = () => {
        if (loopTimer !== null) {
            window.clearTimeout(loopTimer);
            loopTimer = null;
        }
    };

    const emitLoop = () => {
        emitStudioEvent('studio-loop-change', {
            enabled: engine.loopEnabled,
            start: engine.loopStart,
            end: engine.loopEnd,
        });
    };

    const startAt = (startIdx) => {
        clearLoopTimer();
        engine.rebuildKeyIndex();
        engine.isPlaying = true;
        engine.isPaused = false;
        scheduler?.start(engine.events, startIdx);
    };

    scheduler = createScheduler({
        getBpm: () => engine.bpm,
        onEvent: ({ index, ev, gateMs }) => {
            clearLoopTimer();
            engine.activeIndex = index;
            const sheet = getSheet();
            const { highlights, voiceSpecs } = resolveEventPayload(
                ev,
                index,
                (n) => engine.resolveKeysForNote(n),
            );
            sheet?.highlight(index);
            engine.setPlaybackHighlights(highlights);
            engine.setPlaybackVoices(voiceSpecs, gateMs);

            if (
                engine.loopEnabled
                && engine.loopStart !== null
                && engine.loopEnd !== null
                && index >= engine.loopEnd
            ) {
                loopTimer = window.setTimeout(() => {
                    loopTimer = null;
                    if (engine.isPlaying && engine.loopEnabled) {
                        scheduler?.start(engine.events, engine.loopStart);
                        getSheet()?.highlight(engine.loopStart);
                    }
                }, Math.max(0, gateMs));
            }
        },
        onStop: () => stop(),
    });

    function stop() {
        clearLoopTimer();
        scheduler?.stop();
        engine.isPlaying = false;
        engine.isPaused = false;
        engine.activeIndex = -1;
        engine.clearPlaybackVoices();
        player.stopAll();
        getSheet()?.clearHighlight();
        engine.setPlaybackHighlights({});
    }

    return {
        rebuildOffsets: (events) => scheduler?.rebuildOffsets(events),
        reanchor: (index) => scheduler?.reanchor(index),

        play() {
            if (!engine.events.length || (engine.isPlaying && !engine.isPaused)) return;
            let startIdx = engine.activeIndex >= 0 && engine.activeIndex < engine.events.length
                ? engine.activeIndex
                : 0;
            if (
                engine.loopEnabled
                && engine.loopStart !== null
                && engine.loopEnd !== null
                && (startIdx < engine.loopStart || startIdx > engine.loopEnd)
            ) {
                startIdx = engine.loopStart;
            }
            startAt(startIdx);
        },

        pause() {
            if (!engine.isPlaying) return;
            clearLoopTimer();
            scheduler?.stop();
            engine.isPaused = true;
            engine.isPlaying = false;
            engine.clearPlaybackVoices();
            player.stopAll();
            getSheet()?.clearHighlight();
        },

        stop,

        jumpToEvent(index) {
            const idx = Number(index);
            if (!Number.isInteger(idx) || idx < 0 || idx >= engine.events.length) return;
            engine.activeIndex = idx;
            startAt(idx);
            getSheet()?.highlight(idx);
        },

        setLoopPoint(index) {
            const idx = Number(index);
            if (!Number.isInteger(idx) || idx < 0 || idx >= engine.events.length) return;
            if (engine.loopStart === null || engine.loopEnd !== null) {
                engine.loopStart = idx;
                engine.loopEnd = null;
                engine.loopEnabled = false;
            } else {
                engine.loopEnd = idx;
                if (engine.loopEnd < engine.loopStart) {
                    [engine.loopStart, engine.loopEnd] = [engine.loopEnd, engine.loopStart];
                }
                engine.loopEnabled = true;
            }
            getSheet()?.highlightLoop(engine.loopStart, engine.loopEnd);
            emitLoop();
        },

        toggleLoop() {
            if (engine.loopStart === null || engine.loopEnd === null) return;
            engine.loopEnabled = !engine.loopEnabled;
            emitLoop();
        },

        clearLoop() {
            clearLoopTimer();
            engine.loopEnabled = false;
            engine.loopStart = engine.loopEnd = null;
            getSheet()?.highlightLoop(null, null);
            emitLoop();
        },

        destroy() {
            clearLoopTimer();
            scheduler?.stop();
        },
    };
}
