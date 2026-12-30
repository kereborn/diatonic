import { createSplitKeyAudioAdapter } from '../audio/split-key-audio.js';

export function createSplitKeyBankState(audioEngine = null) {
    const audio = createSplitKeyAudioAdapter(audioEngine);

    return {
        activePointers: new Map(),
        playbackHighlights: {},
        playbackVoices: new Map(),
        _playbackReleaseTimer: null,
        _blurHandler: null,

        initBank() {
            if (this._blurHandler) {
                return;
            }
            this._blurHandler = () => this.clearAllPointers();
            window.addEventListener('blur', this._blurHandler);
        },

        destroyBank() {
            if (this._blurHandler) {
                window.removeEventListener('blur', this._blurHandler);
                this._blurHandler = null;
            }
            this.clearPlaybackVoices();
            this.clearAllPointers();
        },

        setPlaybackHighlights(nextMap = {}) {
            this.playbackHighlights = nextMap && typeof nextMap === 'object' ? { ...nextMap } : {};
        },

        clearPlaybackVoices() {
            if (this._playbackReleaseTimer !== null) {
                window.clearTimeout(this._playbackReleaseTimer);
                this._playbackReleaseTimer = null;
            }
            for (const voiceKey of this.playbackVoices.values()) {
                audio.stop(voiceKey);
            }
            this.playbackVoices.clear();
        },

        setPlaybackVoices(specs = [], gateMs = null) {
            this.clearPlaybackVoices();

            for (const spec of specs) {
                if (!spec || !spec.value) {
                    continue;
                }
                const voiceKey = audio.play(spec.value, spec.direction, {
                    group: spec.group ?? 'treble',
                    kind: spec.kind ?? 'note',
                    durationMs: gateMs,
                });
                if (voiceKey) {
                    this.playbackVoices.set(spec.id ?? voiceKey, voiceKey);
                }
            }

            if (typeof gateMs === 'number' && gateMs > 0 && this.playbackVoices.size > 0) {
                this._playbackReleaseTimer = window.setTimeout(() => {
                    this._playbackReleaseTimer = null;
                    this.clearPlaybackVoices();
                }, gateMs);
            }
        },

        classFor(key) {
            const dirs = new Set();

            for (const entry of this.activePointers.values()) {
                if (entry.key === key && (entry.direction === 'push' || entry.direction === 'pull')) {
                    dirs.add(entry.direction);
                }
            }

            const playbackDir = this.playbackHighlights[key];
            if (playbackDir === 'push' || playbackDir === 'pull') {
                dirs.add(playbackDir);
            }

            return {
                'is-push': dirs.has('push'),
                'is-pull': dirs.has('pull'),
            };
        },

        resolveDirection(event, el) {
            const rect = el.getBoundingClientRect();
            if (el.dataset.orientation === 'vertical') {
                const midpoint = rect.left + rect.width / 2;
                const isLeft = event.clientX <= midpoint;
                if (el.dataset.group === 'bass') {
                    return isLeft ? 'push' : 'pull';
                }
                return isLeft ? 'pull' : 'push';
            }
            const midpoint = rect.top + rect.height / 2;
            return event.clientY <= midpoint ? 'push' : 'pull';
        },

        onPointerDown(event, el) {
            if (el.dataset.empty === 'true') {
                return;
            }

            event.preventDefault();

            const key = el.dataset.key;
            const group = el.dataset.group ?? 'treble';
            const kind = el.dataset.kind ?? 'note';
            const direction = this.resolveDirection(event, el);
            const value = direction === 'push' ? (el.dataset.top ?? '') : (el.dataset.bottom ?? '');

            if (!value) {
                return;
            }

            if (this.activePointers.has(event.pointerId)) {
                this.releasePointer(event.pointerId);
            }

            try {
                el.setPointerCapture(event.pointerId);
            } catch {
                // Ignore synthetic or non-capturable pointer events.
            }

            const voiceKey = audio.play(value, direction, { group, kind });

            const next = new Map(this.activePointers);
            next.set(event.pointerId, { key, direction, voiceKey });
            this.activePointers = next;
        },

        onPointerUp(event) {
            this.releasePointer(event.pointerId);
        },

        onPointerLeave(event, el) {
            if (el.hasPointerCapture?.(event.pointerId)) {
                return;
            }
            this.releasePointer(event.pointerId);
        },

        releasePointer(pointerId) {
            const entry = this.activePointers.get(pointerId);
            if (!entry) {
                return;
            }

            audio.stop(entry.voiceKey);

            const next = new Map(this.activePointers);
            next.delete(pointerId);
            this.activePointers = next;
        },

        clearAllPointers() {
            if (this.activePointers.size === 0) {
                return;
            }

            for (const entry of this.activePointers.values()) {
                audio.stop(entry.voiceKey);
            }
            this.activePointers = new Map();
        },
    };
}
