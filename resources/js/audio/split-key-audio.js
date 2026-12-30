export function createSplitKeyAudioAdapter(engine) {
    const voices = new Map();
    let seq = 0;

    function play(value, direction, meta = {}) {
        const group = meta.group ?? 'treble';
        const kind = meta.kind ?? 'note';
        const durationMs = meta.durationMs ?? null;
        const handleKey = `${group}:${kind}:${direction}:${value}:${++seq}`;

        let engineHandle = null;

        if (typeof engine?.play === 'function') {
            engineHandle = engine.play(value, direction, { group, kind, durationMs, voiceKey: handleKey });
        } else if (group === 'bass' && kind === 'chord' && typeof engine?.playChord === 'function') {
            engineHandle = engine.playChord(value, direction, { voiceKey: handleKey, durationMs }) ?? handleKey;
        } else if (typeof engine?.playNote === 'function') {
            engineHandle = engine.playNote(value, direction, { group, kind, voiceKey: handleKey, durationMs }) ?? handleKey;
        }

        voices.set(handleKey, engineHandle);
        return handleKey;
    }

    function stop(handleKey) {
        if (!handleKey || !voices.has(handleKey)) {
            return;
        }
        const engineHandle = voices.get(handleKey);
        voices.delete(handleKey);

        if (typeof engine?.stop === 'function') {
            engine.stop(engineHandle ?? handleKey);
        } else if (typeof engine?.stopVoice === 'function') {
            engine.stopVoice(engineHandle ?? handleKey);
        }
    }

    function stopAll() {
        if (typeof engine?.stopAll === 'function') {
            engine.stopAll();
        } else {
            for (const [handleKey, engineHandle] of voices.entries()) {
                if (typeof engine?.stopVoice === 'function') {
                    engine.stopVoice(engineHandle ?? handleKey);
                }
            }
        }
        voices.clear();
    }

    return { play, stop, stopAll };
}
