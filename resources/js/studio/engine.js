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
        keyOrientation: 'horizontal', // 'horizontal' | 'vertical'

        isPlaying: false,
        isPaused: false,
        activeIndex: -1,
        _schedulerTimer: null,
        _abcRenderTimer: null,
        _sheetNoteGroups: [],
        _sheetVisualObj: null,
        _lastRenderedAbc: null,
        _onLivewireUpdate: null,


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
                this.renderSheet(this.abc, { force: true });
                this.emitVisibility();
            });

            this._onLivewireUpdate = () => this.scheduleSheetRender(this.abc, { force: true });
            window.addEventListener('livewire:navigated', this._onLivewireUpdate);
            document.addEventListener('livewire:morph', this._onLivewireUpdate);
        },

        setTheme(mode) {
            const valid = mode === 'light' || mode === 'dark' || mode === 'system' ? mode : 'system';
            this.theme = valid;
            document.documentElement.setAttribute('data-theme', valid);
            localStorage.setItem('studio-theme', valid);
        },

        _handleLivewireUpdate() {
            this.scheduleSheetRender(this.abc, { force: true });
        },

        destroy() {
            this.stop();
            this.destroyBank();
            if (this._abcRenderTimer !== null) {
                window.clearTimeout(this._abcRenderTimer);
                this._abcRenderTimer = null;
            }
            if (this._onLivewireUpdate) {
                window.removeEventListener('livewire:navigated', this._onLivewireUpdate);
                document.removeEventListener('livewire:morph', this._onLivewireUpdate);
                this._onLivewireUpdate = null;
            }
        },

        sync(payload = {}) {
            if (typeof payload.abc === 'string') {
                this.abc = payload.abc;
                this.scheduleSheetRender(this.abc);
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
            this.clearSheetHighlight();
        },

        stop() {
            this.clearScheduler();
            this.isPlaying = false;
            this.isPaused = false;
            this.activeIndex = -1;
            player.stopAll();
            this.clearSheetHighlight();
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

            this.highlightSheetNote(index, notes);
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
            if (key === 'sheet' && this.visibility.sheet) {
                this.scheduleSheetRender(this.abc, { force: true });
            }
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

        scheduleSheetRender(source = this.abc, options = {}) {
            if (this._abcRenderTimer !== null) {
                window.clearTimeout(this._abcRenderTimer);
            }
            this._abcRenderTimer = window.setTimeout(() => {
                this._abcRenderTimer = null;
                this.renderSheet(source, options);
            }, 40);
        },

        renderSheet(source = this.abc, options = {}) {
            const force = Boolean(options?.force);
            const attempt = Number(options?.attempt ?? 0);
            const target = this.$refs?.sheetCanvas;

            if (!target || !target.isConnected) {
                if (attempt < 10) {
                    window.requestAnimationFrame(() => this.renderSheet(source, { force, attempt: attempt + 1 }));
                }
                return;
            }

            const width = target.getBoundingClientRect().width;
            if (width <= 0 && attempt < 12) {
                window.requestAnimationFrame(() => this.renderSheet(source, { force, attempt: attempt + 1 }));
                return;
            }

            const renderAbc = window.ABCJS?.renderAbc ?? window.abcjs?.renderAbc;
            if (typeof renderAbc !== 'function') {
                if (attempt < 12) {
                    window.setTimeout(() => this.renderSheet(source, { force, attempt: attempt + 1 }), 100);
                }
                return;
            }

            const normalized = String(source ?? '').trim();
            const hasSvg = Boolean(target.querySelector('svg'));

            if (!force && hasSvg && normalized === this._lastRenderedAbc) {
                return;
            }

            this._lastRenderedAbc = normalized;
            const abcText = normalized || 'X:1\nT:Untitled\nM:4/4\nL:1/4\nK:C\nC D E F|';

            try {
                target.innerHTML = '';
                renderAbc(target, abcText, {
                    responsive: 'resize',
                    add_classes: true,
                });
                this._indexSheetNotes();
            } catch (err) {
                console.warn('[studioEngine] abcjs render failed', err);
            }
        },

        _indexSheetNotes() {
            const svg = this.$refs?.sheetCanvas?.querySelector('svg');
            if (!svg) {
                this._sheetNoteGroups = [];
                return;
            }

            const groups = [];
            const seen = new Set();

            const pushGroup = (el) => {
                if (!el || seen.has(el)) {
                    return;
                }
                if (el.classList?.contains('abcjs-rest') || el.closest?.('.abcjs-rest')) {
                    return;
                }
                seen.add(el);
                groups.push(el);
            };

            // Prefer abcjs visualObj note elemsets when present
            const lines = this._sheetVisualObj?.lines;
            if (Array.isArray(lines)) {
                for (const line of lines) {
                    for (const staff of line?.staff ?? []) {
                        for (const voice of staff?.voices ?? []) {
                            for (const item of voice ?? []) {
                                if (item?.el_type !== 'note' || !Array.isArray(item.elemset)) {
                                    continue;
                                }
                                const container = item.elemset.find((node) => node?.tagName === 'g')
                                    ?? item.elemset[0]?.parentElement
                                    ?? item.elemset[0];
                                pushGroup(container);
                            }
                        }
                    }
                }
            }

            // Fallback to DOM query if visualObj has no elemsets
            if (groups.length === 0) {
                const candidates = svg.querySelectorAll(
                    'g.abcjs-note, g[class*="abcjs-n"], .abcjs-note_head'
                );
                for (const el of candidates) {
                    if (el.querySelector('path, ellipse, circle, use') || el.matches('path, ellipse, circle, use')) {
                        pushGroup(el);
                    }
                }
            }

            this._sheetNoteGroups = groups;
        },

        highlightSheetNote(index) {
            this.clearSheetHighlight();

            const group = this._sheetNoteGroups[index];
            if (!group) {
                return;
            }

            group.classList.add('is-playing-note');
            for (const node of group.querySelectorAll('path, ellipse, circle, use, rect, polygon')) {
                node.classList.add('is-playing-note');
            }
        },

        clearSheetHighlight() {
            const svg = this.$refs?.sheetCanvas?.querySelector('svg');
            if (svg) {
                for (const el of svg.querySelectorAll('.is-playing-note')) {
                    el.classList.remove('is-playing-note');
                }
            }
            for (const el of this._sheetNoteGroups) {
                el.classList.remove('is-playing-note');
            }
        },

        setKeyOrientation(mode) {
            this.keyOrientation = mode === 'vertical' ? 'vertical' : 'horizontal';
            window.dispatchEvent(new CustomEvent('studio-key-orientation', {
                detail: { orientation: this.keyOrientation },
            }));
        },
    };
}
