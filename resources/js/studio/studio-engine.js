import ABCJS from 'abcjs';

window.ABCJS = ABCJS;

const DEFAULT_BPM = 120;
const MIN_BPM = 30;
const MAX_BPM = 300;

function clampBpm(value, fallback = DEFAULT_BPM) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) {
        return fallback;
    }

    return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(parsed)));
}

function positiveNumber(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function resolveEventBeats(ev) {
    if (!ev || typeof ev !== 'object') {
        return 1;
    }

    const explicitBeats = positiveNumber(ev.beats ?? ev.durationBeats);
    if (explicitBeats !== null) {
        return explicitBeats;
    }

    const notes = Array.isArray(ev.notes) ? ev.notes : [];
    let maxNoteBeats = 0;
    for (const note of notes) {
        const b = positiveNumber(note?.beats ?? note?.durationBeats);
        if (b !== null && b > maxNoteBeats) {
            maxNoteBeats = b;
        }
    }
    if (maxNoteBeats > 0) {
        return maxNoteBeats;
    }

    return positiveNumber(ev.duration ?? ev.length) ?? 1;
}

function resolveNoteDurationMs(note, eventBeats, bpm, gateRatio = 0.9) {
    const beatMs = 60_000 / bpm;
    const directMs = positiveNumber(note?.durationMs);
    if (directMs !== null) {
        return Math.max(50, Math.round(directMs));
    }

    const noteBeats = positiveNumber(note?.beats ?? note?.durationBeats ?? note?.duration);
    const beats = noteBeats ?? eventBeats;
    const rawMs = beats * beatMs;
    const gatedMs = note?.tie ? rawMs : rawMs * gateRatio;

    return Math.max(50, Math.round(gatedMs));
}

let activeRunner = null;

function stopActiveRunner() {
    if (activeRunner?.timer !== null && activeRunner?.timer !== undefined) {
        window.clearTimeout(activeRunner.timer);
    }
    activeRunner = null;
}

function broadcastState(state) {
    window.dispatchEvent(new CustomEvent('studio-engine-sync', {
        detail: { ...state },
    }));
}

export function createStudioEngine(initial = {}) {
    const initialBpm = clampBpm(initial.bpm, DEFAULT_BPM);

    return {
        abc: initial.abc ?? '',
        events: Array.isArray(initial.events) ? initial.events : [],
        bpm: initialBpm,
        _serverBpm: initialBpm,
        _bpmDirty: false,
        isPlaying: false,
        isPaused: false,
        activeIndex: null,
        _resumeIndex: null,
        _syncHandler: null,
        _transportHandler: null,
        _tempoHandler: null,

        init() {
            this._syncHandler = (event) => {
                const detail = event.detail || {};
                if (detail.abc !== undefined) this.abc = detail.abc;
                if (Array.isArray(detail.events)) this.events = detail.events;
                if (detail.bpm !== undefined) {
                    this.bpm = clampBpm(detail.bpm, this.bpm);
                    this._serverBpm = this.bpm;
                    this._bpmDirty = false;
                }
                if (typeof detail.isPlaying === 'boolean') this.isPlaying = detail.isPlaying;
                if (typeof detail.isPaused === 'boolean') this.isPaused = detail.isPaused;
                if ('activeIndex' in detail) this.activeIndex = detail.activeIndex;
            };

            this._transportHandler = (event) => {
                const detail = event.detail || {};
                if (detail.action === 'play') {
                    this.isPlaying = true;
                    this.isPaused = false;
                } else if (detail.action === 'pause') {
                    this.isPlaying = false;
                    this.isPaused = true;
                } else if (detail.action === 'stop') {
                    this.isPlaying = false;
                    this.isPaused = false;
                    this.activeIndex = null;
                }
                if (detail.bpm !== undefined) {
                    this.bpm = clampBpm(detail.bpm, this.bpm);
                }
            };

            this._tempoHandler = (event) => {
                if (event.detail?.bpm !== undefined) {
                    this.bpm = clampBpm(event.detail.bpm, this.bpm);
                    this._bpmDirty = true;
                }
            };

            window.addEventListener('studio-engine-sync', this._syncHandler);
            window.addEventListener('studio-transport', this._transportHandler);
            window.addEventListener('studio-tempo', this._tempoHandler);

            if (activeRunner) {
                this.isPlaying = activeRunner.isPlaying;
                this.isPaused = activeRunner.isPaused;
                this.activeIndex = activeRunner.activeIndex;
                this.bpm = activeRunner.bpm;
            }

            this.$nextTick(() => {
                if (this.abc) {
                    window.dispatchEvent(new CustomEvent('studio-abc-change', {
                        detail: { abc: this.abc },
                    }));
                }
            });
        },

        destroy() {
            if (this._syncHandler) window.removeEventListener('studio-engine-sync', this._syncHandler);
            if (this._transportHandler) window.removeEventListener('studio-transport', this._transportHandler);
            if (this._tempoHandler) window.removeEventListener('studio-tempo', this._tempoHandler);
        },

        sync(next = {}) {
            if (next.abc !== undefined && next.abc !== this.abc) {
                this.abc = next.abc;
                window.dispatchEvent(new CustomEvent('studio-abc-change', {
                    detail: { abc: this.abc },
                }));
            }

            if (Array.isArray(next.events)) {
                this.events = next.events;
                if (activeRunner) {
                    activeRunner.events = next.events;
                }
            }

            if (next.bpm !== undefined) {
                const incomingBpm = clampBpm(next.bpm, this.bpm);
                if (incomingBpm !== this._serverBpm) {
                    this._serverBpm = incomingBpm;
                    this._bpmDirty = false;
                    this.bpm = incomingBpm;
                } else if (!this._bpmDirty) {
                    this.bpm = incomingBpm;
                }
            }
        },

        _startRunner() {
            stopActiveRunner();

            const events = Array.isArray(this.events) ? this.events : [];
            if (!events.length) {
                this.stop();
                return;
            }

            const bpm = clampBpm(this.bpm, DEFAULT_BPM);
            const startIndex = this._resumeIndex ?? this.activeIndex ?? 0;
            this._resumeIndex = null;

            const runner = {
                events,
                bpm,
                isPlaying: true,
                isPaused: false,
                activeIndex: Math.min(Math.max(0, startIndex), events.length - 1),
                timer: null,
            };
            activeRunner = runner;

            const scheduleNext = (delayMs) => {
                if (!activeRunner || activeRunner !== runner || !runner.isPlaying) {
                    return;
                }
                runner.timer = window.setTimeout(step, Math.max(20, delayMs));
            };

            const step = () => {
                if (!activeRunner || activeRunner !== runner || !runner.isPlaying) {
                    return;
                }

                const currentEvents = runner.events;
                if (runner.activeIndex >= currentEvents.length) {
                    this.stop();
                    return;
                }

                const currentIndex = runner.activeIndex;
                this.activeIndex = currentIndex;

                const ev = currentEvents[currentIndex];
                const beats = resolveEventBeats(ev);
                const stepMs = Math.max(60, Math.round(beats * (60_000 / runner.bpm)));

                const notes = Array.isArray(ev?.notes) ? ev.notes : [];
                if (window.diatonicPlayer?.playNote && notes.length > 0) {
                    for (const note of notes) {
                        const token = note?.note ?? note?.chord;
                        if (!token || token === '—') continue;
                        const durationMs = resolveNoteDurationMs(note, beats, runner.bpm);
                        window.diatonicPlayer.playNote(
                            token,
                            note.direction || 'push',
                            durationMs,
                        );
                    }
                }

                broadcastState({
                    abc: this.abc,
                    events: currentEvents,
                    bpm: runner.bpm,
                    isPlaying: true,
                    isPaused: false,
                    activeIndex: currentIndex,
                });

                runner.activeIndex = currentIndex + 1;
                scheduleNext(stepMs);
            };

            step();
        },

        play() {
            this.isPlaying = true;
            this.isPaused = false;
            this._startRunner();

            window.dispatchEvent(new CustomEvent('studio-transport', {
                detail: { action: 'play', bpm: this.bpm, activeIndex: this.activeIndex },
            }));
        },

        pause() {
            if (!this.isPlaying) {
                return;
            }

            this._resumeIndex = this.activeIndex;
            this.isPlaying = false;
            this.isPaused = true;
            stopActiveRunner();

            broadcastState({
                abc: this.abc,
                events: this.events,
                bpm: this.bpm,
                isPlaying: false,
                isPaused: true,
                activeIndex: this.activeIndex,
            });

            window.dispatchEvent(new CustomEvent('studio-transport', {
                detail: { action: 'pause', bpm: this.bpm, activeIndex: this.activeIndex },
            }));
        },

        stop() {
            this._resumeIndex = null;
            this.isPlaying = false;
            this.isPaused = false;
            this.activeIndex = null;
            stopActiveRunner();

            window.dispatchEvent(new CustomEvent('studio-highlights', {
                detail: { highlights: {} },
            }));

            broadcastState({
                abc: this.abc,
                events: this.events,
                bpm: this.bpm,
                isPlaying: false,
                isPaused: false,
                activeIndex: null,
            });

            window.dispatchEvent(new CustomEvent('studio-transport', {
                detail: { action: 'stop', bpm: this.bpm, activeIndex: null },
            }));
        },

        setBpm(value) {
            this.bpm = clampBpm(value, this.bpm);
            this._bpmDirty = true;

            if (activeRunner && this.isPlaying) {
                this._resumeIndex = activeRunner.activeIndex;
                this._startRunner();
            }

            window.dispatchEvent(new CustomEvent('studio-tempo', {
                detail: { bpm: this.bpm },
            }));
        },
    };
}

export function registerStudioEngine() {
    window.studioEngine = createStudioEngine;

    const attach = () => {
        const alpine = window.Alpine;
        if (alpine && typeof alpine.data === 'function') {
            alpine.data('studioEngine', createStudioEngine);
            return true;
        }
        return false;
    };

    if (attach()) {
        return;
    }

    document.addEventListener('alpine:init', (e) => {
        const alpine = e.detail?.alpine || window.Alpine;
        if (alpine && typeof alpine.data === 'function') {
            alpine.data('studioEngine', createStudioEngine);
        }
    });

    document.addEventListener('livewire:init', () => {
        attach();
    });
}
