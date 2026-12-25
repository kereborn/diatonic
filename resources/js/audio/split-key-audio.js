export function createSplitKeyAudioAdapter(engine) {
    const voices = new Map();
    let seq = 0;

    function play(value, direction, meta = {}) {
        const group = meta.group ?? 'treble';
        const kind = meta.kind ?? 'note';
        const durationMs = meta.durationMs ?? null;
        const voiceKey = `${group}:${kind}:${direction}:${value}:${++seq}`;

        if (group === 'bass' && kind === 'chord') {
            engine?.playChord?.(value, direction, { voiceKey, durationMs });
        } else {
            engine?.playNote?.(value, direction, { group, kind, voiceKey, durationMs });
        }

        voices.set(voiceKey, { value, direction, group, kind });
        return voiceKey;
    }

    function stop(voiceKey) {
        if (!voiceKey || !voices.has(voiceKey)) {
            return;
        }
        voices.delete(voiceKey);
        engine?.stopVoice?.(voiceKey);
    }

    function stopAll() {
        for (const voiceKey of voices.keys()) {
            engine?.stopVoice?.(voiceKey);
        }
        voices.clear();
    }

    return { play, stop, stopAll };
}
