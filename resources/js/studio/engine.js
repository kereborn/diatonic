import { attachGlobalPlayer, downloadMidi } from './audio.js';
import { createSplitKeyBankState } from '../components/split-key-bank.js';

export function studioEngine(initial = {}) {
    const player = attachGlobalPlayer();
    const bankState = createSplitKeyBankState(player);

    return {
        ...bankState,

        theme: localStorage.getItem('studio-theme') || 'system',
        abc: initial.abc ?? '',
        events: Array.isArray(initial.events) ? initial.events : [],
        bpm: Number(initial.bpm) || 120,
        _serverBpm: Number(initial.bpm) || 120,
        _bpmDirty: false,
        bellowsDirection: initial.bellowsDirection ?? 'push',

        isPlaying: false,
        isPaused: false,
        activeIndex: -1,
        _schedulerTimer: null,
        _lastRenderedAbc: null,

        visibility: {
            treble: true,
            bass: true,
            abc: true,
            sheet: true,
            labels: true,
            highlights: true,
        },

        init() {
            this.initBank();
            this.setTheme(this.theme);

            this.$nextTick(() => {
                this.renderSheet(this.abc);
                this.emitVisibility();
            });
        },

        setTheme(mode) {
            const valid = mode === 'light' || mode === 'dark' || mode === 'system' ? mode : 'system';
            this.theme = valid;
            document.documentElement.setAttribute('data-theme', valid);
            localStorage.setItem('studio-theme', valid);
        },

        destroy() {
            this.stop();
            this.destroyBank();
        },

        sync(payload = {}) {
            if (typeof payload.abc === 'string') {
                this.abc = payload.abc;
                this.renderSheet(this.abc);
                window.dispatchEvent(new CustomEvent('studio-abc-change', { detail: { abc: this.abc } }));
            }

            if (Array.isArray(payload.events)) {
                this.events = payload.events;
            }

            if (payload.bpm !== undefined && payload.bpm !== null) {
                const incoming = Number(payload.bpm);
                if (Number.isFinite(incoming)) {
                    const serverChanged = incoming !== this._serverBpm;
                    this._serverBpm = incoming;
                    if (!this._bpmDirty || serverChanged) {
                        this.bpm = this._clampBpm(incoming);
                        this._bpmDirty = false;
                    }
                }
            }

            window.dispatchEvent(new CustomEvent('studio-engine-sync', {
                detail: { abc: this.abc, events: this.events, bpm: this.bpm },
            }));
        },

        _clampBpm(value) {
            const parsed = Math.round(Number(value));
            if (!Number.isFinite(parsed)) {
                return this._serverBpm || 120;
            }
            return Math.max(30, Math.min(300, parsed));
        },

        setBpm(rawValue) {
            this.bpm = this._clampBpm(rawValue);
            this._bpmDirty = true;
        },

        resolveEventBeats(ev) {
            if (!ev || typeof ev !== 'object') {
                return 1;
            }
            const notes = Array.isArray(ev.notes) ? ev.notes : [];
            const maxNoteBeats = notes.reduce((m, n) => Math.max(m, Number(n?.beats) || 0), 0);
            const candidate = ev.beats
                ?? ev.durationBeats
                ?? (maxNoteBeats > 0 ? maxNoteBeats : null)
                ?? ev.duration
                ?? ev.length
                ?? 1;
            const parsed = Number(candidate);
            return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
        },

        play() {
            if (this.events.length === 0) {
                return;
            }
            if (this.isPlaying && !this.isPaused) {
                return;
            }

            this.clearScheduler();
            this.isPlaying = true;
            this.isPaused = false;

            const startIdx = this.activeIndex >= 0 && this.activeIndex < this.events.length
                ? this.activeIndex
                : 0;

            this._scheduleEvent(startIdx);
        },

        pause() {
            if (!this.isPlaying) {
                return;
            }
            this.clearScheduler();
            this.isPaused = true;
            this.isPlaying = false;
            player.stopAll();
        },

        stop() {
            this.clearScheduler();
            this.isPlaying = false;
            this.isPaused = false;
            this.activeIndex = -1;
            player.stopAll();
            this.setPlaybackHighlights({});
        },

        jumpToEvent(index) {
            const idx = Number(index);
            if (!Number.isInteger(idx) || idx < 0 || idx >= this.events.length) {
                return;
            }
            this.clearScheduler();
            this.isPlaying = true;
            this.isPaused = false;
            this._scheduleEvent(idx);
        },

        clearScheduler() {
            if (this._schedulerTimer !== null) {
                window.clearTimeout(this._schedulerTimer);
                this._schedulerTimer = null;
            }
        },

        _scheduleEvent(index) {
            if (!this.isPlaying || index >= this.events.length) {
                this.stop();
                return;
            }

            this.activeIndex = index;
            const ev = this.events[index];
            const beats = this.resolveEventBeats(ev);
            const stepMs = Math.max(60, Math.round(beats * (60_000 / this.bpm)));
            const gateMs = ev?.tie ? stepMs : Math.max(50, Math.round(stepMs * 0.88));

            const nextHighlights = {};
            const notes = Array.isArray(ev?.notes) ? ev.notes : [];

            for (const note of notes) {
                const dir = note.direction === 'pull' ? 'pull' : 'push';
                if (note.key) {
                    nextHighlights[note.key] = dir;
                }
                player.play(note.note ?? note.value ?? '', dir, {
                    group: note.voice ?? note.group ?? 'treble',
                    kind: note.kind ?? 'note',
                    durationMs: gateMs,
                });
            }

            this.setPlaybackHighlights(nextHighlights);

            this._schedulerTimer = window.setTimeout(() => {
                this._scheduleEvent(index + 1);
            }, stepMs);
        },

        setPlaybackHighlights(nextMap = {}) {
            bankState.setPlaybackHighlights.call(this, nextMap);
            window.dispatchEvent(new CustomEvent('studio-highlights', {
                detail: { highlights: this.playbackHighlights },
            }));
        },

        toggleVisibility(key) {
            if (!(key in this.visibility)) {
                return;
            }
            this.visibility[key] = !this.visibility[key];
            this.emitVisibility();
        },

        emitVisibility() {
            window.dispatchEvent(new CustomEvent('studio-visibility', {
                detail: { ...this.visibility },
            }));
        },

        exportMidi() {
            downloadMidi(this.events, this.bpm, 'accordion-studio.mid');
        },

        printSheet() {
            window.print();
        },

        renderSheet(source = this.abc) {
            const target = this.$refs.sheetCanvas;
            if (!target || typeof window.ABCJS?.renderAbc !== 'function') {
                return;
            }
            const normalized = String(source ?? '').trim();
            if (normalized === this._lastRenderedAbc) {
                return;
            }
            this._lastRenderedAbc = normalized;
            window.ABCJS.renderAbc(target, normalized || 'X:1\nT:Untitled\nK:C\nz4|', {
                responsive: 'resize',
                add_classes: true,
            });
        },
    };
}
