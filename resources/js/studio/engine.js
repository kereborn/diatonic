import { attachGlobalPlayer, downloadMidi } from './audio.js';
import { createSplitKeyBankState } from '../components/split-key-bank.js';
import { buildKeyIndex, resolveKeysForNote } from './keyIndex.js';
import { resolveEventBeats } from './timeline.js';
import { createScheduler, resolveEventPayload } from './scheduler.js';
import { createSheetController } from './sheetController.js';
import {
    applyTheme,
    bindAbcChangeListener,
    bindLivewireSync,
    clampBpm,
    emitStudioEvent,
} from './events.js';
import { applyWTablature } from './w-tablature.js';
import { buildChordArpeggioAbc } from './chord-arpeggios.js';

const ABC_EDITOR_SELECTOR =
    'textarea.abc-editor__textarea, textarea[name*="abc" i], textarea[wire\\:model*="abc" i], textarea[x-model*="abc" i], textarea.studio-abc-editor, .studio-abc-editor textarea, [data-abc-editor]';

export function studioEngine(initial = {}) {
    const player = attachGlobalPlayer();
    const bankState = createSplitKeyBankState(player);
    const savedConfig = initial.savedConfig ?? {};

    const initialTheme = savedConfig.theme || localStorage.getItem('studio-theme') || 'system';
    const initialRowStyle = savedConfig.rowStyle || localStorage.getItem('studio-row-style') || 'primes';
    const initialKeyOrientation = savedConfig.keyOrientation || localStorage.getItem('studio-key-orientation') || 'horizontal';
    const initialTuning = savedConfig.tuning || localStorage.getItem('studio-tuning') || 'gc-mp-koen';
    // const localTheme = localStorage.getItem('studio-theme');

    let keyIndex = { byId: new Map(), byPitch: new Map() };
    let unbindLivewire = null;
    let unbindAbcChange = null;
    let scheduler = null;
    let sheet = null;
    let loopTimer = null;

    function clearLoopTimer() {
        if (loopTimer !== null) {
            window.clearTimeout(loopTimer);
            loopTimer = null;
        }
    }

    return {
        ...bankState,

        theme: localStorage.getItem('studio-theme') || 'system',
        rowStyle: localStorage.getItem('studio-row-style') || 'primes',
        mode: initial.mode ?? 'studio',
        activeChord: 'C',
        abc: initial.abc ?? '',
        events: Array.isArray(initial.events) ? initial.events : [],
        bpm: Number(initial.bpm) || 120,
        _serverBpm: Number(initial.bpm) || 120,
        _bpmDirty: false,
        bellowsDirection: initial.bellowsDirection ?? 'pull',
        keyOrientation: 'horizontal',
        buttonRowMap: initial.buttonRowMap ?? {},
        pullButtonRowMap: initial.pullButtonRowMap ?? {},

        isPlaying: false,
        isPaused: false,
        activeIndex: -1,

        loopEnabled: false,
        loopStart: null,
        loopEnd: null,

        _pendingRoot: null,
        _pendingTimer: null,
        _boundKeydown: null,

        visibility: {
            treble: true,
            bass: true,
            abc: true,
            sheet: true,
            labels: true,
            highlights: true,
            tabNoteNames: false,
            tabButtonRows: false,
            tabPullButtons: false,
            tabMergedPushPull: true,
        },

        init() {
            this.initBank();
            this.setTheme(this.theme);
            this.rebuildKeyIndex();
            this.setTheme(this.theme);
            emitStudioEvent('studio-key-orientation', { orientation: this.keyOrientation });


            sheet = createSheetController(() => this.$refs?.sheetCanvas, {
                getEvents: () => this.events,
                onNoteClick: (index, _abcElem, mouseEvent) => {
                    if (mouseEvent?.shiftKey) {
                        this.setLoopPoint(index);
                        return;
                    }
                    this.jumpToEvent(index);
                },
            });

            scheduler = createScheduler({
                getBpm: () => this.bpm,
                onEvent: ({ index, ev, gateMs }) => {
                    clearLoopTimer();
                    this.activeIndex = index;
                    const { highlights, voiceSpecs } = resolveEventPayload(
                        ev,
                        index,
                        (note) => this.resolveKeysForNote(note),
                    );
                    sheet.highlight(index);
                    this.setPlaybackHighlights(highlights);
                    this.setPlaybackVoices(voiceSpecs, gateMs);

                    if (
                        this.loopEnabled
                        && this.loopStart !== null
                        && this.loopEnd !== null
                        && index >= this.loopEnd
                    ) {
                        loopTimer = window.setTimeout(() => {
                            loopTimer = null;
                            if (this.isPlaying && this.loopEnabled) {
                                scheduler?.start(this.events, this.loopStart);
                                sheet?.highlight(this.loopStart);
                            }
                        }, Math.max(0, gateMs));
                    }
                },
                onStop: () => this.stop(),
            });

            this.$nextTick(() => {
                this.rebuildKeyIndex();
                sheet.render(this.getRenderableAbc(), { force: true });
                sheet.highlightLoop(this.loopStart, this.loopEnd);
                this.emitVisibility();
            });

            unbindLivewire = bindLivewireSync(() => {
                window.requestAnimationFrame(() => {
                    this.rebuildKeyIndex();
                    sheet.reindex();
                });
                sheet.scheduleRender(this.getRenderableAbc(), { force: true });
            });

            unbindAbcChange = bindAbcChangeListener(() => {
                const scope = this.$root ?? document;
                return this.$refs?.abcEditor ?? scope.querySelector(ABC_EDITOR_SELECTOR);
            });

            if (this.mode === 'chords') {
                this._boundKeydown = (e) => this.handleChordKeydown(e);
                window.addEventListener('keydown', this._boundKeydown);
            }
        },

        destroy() {
            clearLoopTimer();
            this.stop();
            this.destroyBank();
            sheet?.destroy();
            unbindLivewire?.();
            unbindLivewire = null;
            unbindAbcChange?.();
            unbindAbcChange = null;

            if (this._boundKeydown) {
                window.removeEventListener('keydown', this._boundKeydown);
                this._boundKeydown = null;
            }
            if (this._pendingTimer !== null) {
                window.clearTimeout(this._pendingTimer);
                this._pendingTimer = null;
            }
        },

        setKeyOrientation(mode) {
            this.keyOrientation = mode === 'vertical' ? 'vertical' : 'horizontal';
            this.persistConfig({ keyOrientation: this.keyOrientation });
            emitStudioEvent('studio-key-orientation', { orientation: this.keyOrientation });
        },

        persistConfig(partial = {}) {
            const payload = {
                theme: this.theme,
                rowStyle: this.rowStyle,
                keyOrientation: this.keyOrientation,
                tuning: this.tuning,
                ...partial,
            };

            localStorage.setItem('studio-theme', payload.theme);
            localStorage.setItem('studio-row-style', payload.rowStyle);
            localStorage.setItem('studio-key-orientation', payload.keyOrientation);
            localStorage.setItem('studio-tuning', payload.tuning);

            if (this.mode === 'config' && this.$wire && typeof this.$wire.saveConfig === 'function') {
                this.$wire.saveConfig(payload);
            }
        },

        setTheme(mode) {
            this.theme = applyTheme(mode);
            this.persistConfig({ theme: this.theme });
        },

        setRowStyle(mode) {
            const valid = ['superscript', 'chevrons', 'primes', 'bars', 'dots'];
            this.rowStyle = valid.includes(mode) ? mode : 'primes';
            this.persistConfig({ rowStyle: this.rowStyle });
            sheet?.scheduleRender(this.getRenderableAbc(), { force: true });
        },

        setTuning(nextTuning) {
            this.tuning = String(nextTuning || 'gc-mp-koen');
            this.persistConfig({ tuning: this.tuning });
            this.sync({ tuning: this.tuning });
        },

        rebuildKeyIndex() {
            keyIndex = buildKeyIndex(document);
        },

        resolveKeysForNote(note) {
            if (keyIndex.byId.size === 0) {
                this.rebuildKeyIndex();
            }
            return resolveKeysForNote(note, keyIndex, document);
        },

        buildLiveButtonRowMaps() {
            const pushPrimary = {};
            const pullPrimary = {};
            const pushFallback = {};
            const pullFallback = {};

            const buttons = document.querySelectorAll('.split-key[data-group="treble"][data-key]');

            for (const btn of buttons) {
                const rowMatch = String(btn.dataset.rank || '').match(/\d+/);
                const rowNum = rowMatch ? Number(rowMatch[0]) : 0;
                const index = Number(btn.dataset.index);
                if (rowNum <= 0 || !Number.isFinite(index)) continue;

                const code = `${index + 1}R${rowNum}`;
                const topPitch = String(btn.dataset.top || '').trim().toUpperCase();
                const bottomPitch = String(btn.dataset.bottom || '').trim().toUpperCase();
                const isDefaultRow = rowNum <= 2;

                if (topPitch) {
                    const target = isDefaultRow ? pushPrimary : pushFallback;
                    if (!target[topPitch]) target[topPitch] = code;
                }
                if (bottomPitch) {
                    const target = isDefaultRow ? pullPrimary : pullFallback;
                    if (!target[bottomPitch]) target[bottomPitch] = code;
                }
            }

            return {
                push: {
                    ...pushFallback,
                    ...(this.buttonRowMap || {}),
                    ...pushPrimary,
                },
                pull: {
                    ...pullFallback,
                    ...(this.pullButtonRowMap || {}),
                    ...pullPrimary,
                },
            };
        },

        buildBassAvailabilityMap() {
            const map = {};
            const buttons = Array.from(
                document.querySelectorAll('.split-key[data-group="bass"][data-key]'),
            );

            const rankOrder = (btn) => {
                const m = String(btn.dataset.rank || '').match(/\d+/);
                return m ? Number(m[0]) : 99;
            };

            const ordered = [
                ...buttons.filter((btn) => rankOrder(btn) <= 2),
                ...buttons.filter((btn) => rankOrder(btn) > 2),
            ];

            const isChordLabel = (raw) => {
                const v = String(raw ?? '').trim().toUpperCase();
                if (!v) return false;
                if (/[_-](MAJ|MIN|M|DIM|AUG|7|SUS|ADD)/i.test(v)) return true;
                return /^[A-G][#B♯♭]?(?:M|MAJ|MIN|DIM|AUG|SUS)?\d*(?:\/[A-G][#B♯♭]?)?$/.test(v)
                    && !/[A-G][#B♯♭]?-?\d+$/.test(v);
            };

            const ensureEntry = (key) => {
                if (!map[key]) {
                    map[key] = { push: false, pull: false, pushChord: false, pullChord: false };
                }
                return map[key];
            };

            for (const btn of ordered) {
                if (btn.dataset.empty === 'true') continue;
                const halves = btn.querySelectorAll('.split-key__half');
                const topLabel = String(btn.dataset.top || halves[0]?.textContent || '')
                    .trim()
                    .toUpperCase();
                const bottomLabel = String(btn.dataset.bottom || halves[1]?.textContent || '')
                    .trim()
                    .toUpperCase();
                const isChordKind = btn.dataset.kind === 'chord';

                for (const [label, side, chordFlag] of [
                    [topLabel, 'push', 'pushChord'],
                    [bottomLabel, 'pull', 'pullChord'],
                ]) {
                    if (!label || !isChordLabel(label)) continue;
                    const hasChord = isChordKind || /7|M|DIM|AUG|SUS/.test(label);
                    const keys = [label];
                    const rootMatch = label.match(/^([A-G][#B]?)/);
                    if (rootMatch && rootMatch[1] !== label) {
                        keys.push(rootMatch[1]);
                    }
                    for (const k of keys) {
                        const entry = ensureEntry(k);
                        entry[side] = true;
                        if (hasChord) entry[chordFlag] = true;
                    }
                }
            }

            return map;
        },

        buildBassChordDirectionMap() {
            const map = {
                A: 'pull',
                D: 'pull',
                E: 'push',
                E7: 'push',
            };

            const avail = this.buildBassAvailabilityMap();
            for (const [key, flags] of Object.entries(avail)) {
                if (key in map) continue;
                if (flags.push && flags.pull) {
                    if (flags.pushChord && flags.pullChord) map[key] = 'pull';
                    else if (flags.pushChord) map[key] = 'push';
                    else if (flags.pullChord) map[key] = 'pull';
                } else if (flags.push) {
                    map[key] = 'push';
                } else if (flags.pull) {
                    map[key] = 'pull';
                }
            }

            return map;
        },

        getRenderableAbc() {
            const source = typeof this.abc === 'string' ? this.abc : '';
            if (!source.trim()) {
                return '';
            }
            const maps = this.buildLiveButtonRowMaps();
            return applyWTablature(source, maps.push, {
                showNotes: Boolean(this.visibility.tabNoteNames),
                showButtonRows: Boolean(this.visibility.tabButtonRows),
                showPullButtons: Boolean(this.visibility.tabPullButtons),
                mergedPushPull: Boolean(this.visibility.tabMergedPushPull),
                pullButtonRowMap: maps.pull,
                chordDirectionMap: this.buildBassChordDirectionMap(),
                bassAvailabilityMap: this.buildBassAvailabilityMap(),
                defaultDirection: this.bellowsDirection || 'pull',
                rowStyle: this.rowStyle,
            });
        },

        renderSheet({ force = true } = {}) {
            sheet?.render(this.getRenderableAbc(), { force });
        },

        scheduleSheetRender(_abc = null, { force = true } = {}) {
            sheet?.scheduleRender(this.getRenderableAbc(), { force });
        },

        handleChordKeydown(e) {
            if (this.mode !== 'chords' || e.metaKey || e.ctrlKey) return;

            const target = e.target;
            if (
                target instanceof HTMLElement
                && target.closest('input, textarea, select, [contenteditable="true"], .studio-abc-editor, .abc-editor__textarea')
            ) {
                return;
            }

            const key = String(e.key || '');
            const lower = key.toLowerCase();

            const flushPending = (acc = '') => {
                if (this._pendingTimer !== null) {
                    window.clearTimeout(this._pendingTimer);
                    this._pendingTimer = null;
                }
                const letter = this._pendingRoot;
                this._pendingRoot = null;
                if (letter) {
                    this.selectChordRoot(letter, acc);
                }
            };

            if (/^[a-g]$/i.test(lower)) {
                e.preventDefault();
                flushPending('');

                const modifierAcc = e.shiftKey ? '#' : (e.altKey ? 'b' : '');
                if (modifierAcc) {
                    this.selectChordRoot(lower.toUpperCase(), modifierAcc);
                    return;
                }

                this._pendingRoot = lower.toUpperCase();
                this._pendingTimer = window.setTimeout(() => flushPending(''), 600);
                return;
            }

            if ((key === '#' || lower === 'b') && this._pendingRoot) {
                e.preventDefault();
                flushPending(key === '#' ? '#' : 'b');
            }
        },

        selectChordRoot(letter, accidental = '') {
            const built = buildChordArpeggioAbc(letter, accidental);
            if (!built) return;

            this.activeChord = built.chord;
            this.abc = built.abc;
            this.events = built.events;
            scheduler?.rebuildOffsets(this.events);
            this.activeIndex = -1;

            const scope = this.$root ?? document;
            const editorEl =
                this.$refs?.abcEditor
                ?? scope.querySelector(ABC_EDITOR_SELECTOR);

            if (editorEl instanceof HTMLTextAreaElement || editorEl instanceof HTMLInputElement) {
                editorEl.value = built.abc;
                editorEl.dispatchEvent(new Event('input', { bubbles: true }));
                editorEl.dispatchEvent(new Event('change', { bubbles: true }));
            }

            if (
                this.$wire
                && typeof this.$wire.set === 'function'
                && Object.prototype.hasOwnProperty.call(this.$wire, 'abc')
            ) {
                this.$wire.set('abc', built.abc, false);
            }

            sheet?.scheduleRender(this.getRenderableAbc(), { force: true });
            emitStudioEvent('studio-abc-change', {
                abc: this.abc,
                chord: this.activeChord,
                events: this.events,
                force: true,
            });
        },


        sync(payload = {}) {
            let shouldRenderSheet = false;

            if (typeof payload.abc === 'string') {
                this.abc = payload.abc;
                shouldRenderSheet = true;
                emitStudioEvent('studio-abc-change', { abc: this.abc });
            }

            for (const key of ['bellowsDirection', 'buttonRowMap', 'pullButtonRowMap']) {
                if (payload[key] !== undefined && payload[key] !== null) {
                    this[key] = payload[key];
                    shouldRenderSheet = true;
                }
            }

            if (shouldRenderSheet) {
                sheet?.scheduleRender(this.getRenderableAbc(), { force: true });
            }

            if (Array.isArray(payload.events)) {
                this.events = payload.events;
                scheduler?.rebuildOffsets(this.events);
            }

            if (payload.bpm !== undefined && payload.bpm !== null) {
                const incoming = Number(payload.bpm);
                if (Number.isFinite(incoming)) {
                    const serverChanged = incoming !== this._serverBpm;
                    this._serverBpm = incoming;
                    if (!this._bpmDirty || serverChanged) {
                        this.bpm = clampBpm(incoming, this._serverBpm || 120);
                        this._bpmDirty = false;
                    }
                }
            }

            this.$nextTick(() => {
                this.rebuildKeyIndex();
                sheet?.reindex();
            });
            emitStudioEvent('studio-engine-sync', {
                abc: this.abc,
                events: this.events,
                bpm: this.bpm,
            });
        },

        setBpm(rawValue) {
            const nextBpm = clampBpm(rawValue, this._serverBpm || 120);
            if (this.isPlaying && this.activeIndex >= 0) {
                scheduler?.reanchor(this.activeIndex);
            }
            this.bpm = nextBpm;
            this._bpmDirty = true;
        },

        resolveEventBeats(ev) {
            return resolveEventBeats(ev);
        },

        setLoopPoint(index) {
            const idx = Number(index);
            if (!Number.isInteger(idx) || idx < 0 || idx >= this.events.length) {
                return;
            }

            if (this.loopStart === null || (this.loopStart !== null && this.loopEnd !== null)) {
                this.loopStart = idx;
                this.loopEnd = null;
                this.loopEnabled = false;
            } else {
                this.loopEnd = idx;
                if (this.loopEnd < this.loopStart) {
                    [this.loopStart, this.loopEnd] = [this.loopEnd, this.loopStart];
                }
                this.loopEnabled = true;
            }

            sheet?.highlightLoop(this.loopStart, this.loopEnd);
            emitStudioEvent('studio-loop-change', {
                enabled: this.loopEnabled,
                start: this.loopStart,
                end: this.loopEnd,
            });
        },

        toggleLoop() {
            if (this.loopStart === null || this.loopEnd === null) {
                return;
            }
            this.loopEnabled = !this.loopEnabled;
            emitStudioEvent('studio-loop-change', {
                enabled: this.loopEnabled,
                start: this.loopStart,
                end: this.loopEnd,
            });
        },

        clearLoop() {
            clearLoopTimer();
            this.loopEnabled = false;
            this.loopStart = null;
            this.loopEnd = null;
            sheet?.highlightLoop(null, null);
            emitStudioEvent('studio-loop-change', {
                enabled: false,
                start: null,
                end: null,
            });
        },

        _startPlaybackAt(startIdx) {
            clearLoopTimer();
            this.rebuildKeyIndex();
            this.isPlaying = true;
            this.isPaused = false;
            scheduler?.start(this.events, startIdx);
        },

        play() {
            if (this.events.length === 0 || (this.isPlaying && !this.isPaused)) {
                return;
            }
            let startIdx = this.activeIndex >= 0 && this.activeIndex < this.events.length
                ? this.activeIndex
                : 0;
            if (
                this.loopEnabled
                && this.loopStart !== null
                && this.loopEnd !== null
                && (startIdx < this.loopStart || startIdx > this.loopEnd)
            ) {
                startIdx = this.loopStart;
            }
            this._startPlaybackAt(startIdx);
        },

        pause() {
            if (!this.isPlaying) {
                return;
            }
            clearLoopTimer();
            scheduler?.stop();
            this.isPaused = true;
            this.isPlaying = false;
            this.clearPlaybackVoices();
            player.stopAll();
            sheet?.clearHighlight();
        },

        stop() {
            clearLoopTimer();
            scheduler?.stop();
            this.isPlaying = false;
            this.isPaused = false;
            this.activeIndex = -1;
            this.clearPlaybackVoices();
            player.stopAll();
            sheet?.clearHighlight();
            this.setPlaybackHighlights({});
        },

        jumpToEvent(index) {
            const idx = Number(index);
            if (!Number.isInteger(idx) || idx < 0 || idx >= this.events.length) {
                return;
            }
            this.activeIndex = idx;
            this._startPlaybackAt(idx);
            sheet?.highlight(idx);
        },

        setPlaybackHighlights(nextMap = {}) {
            bankState.setPlaybackHighlights.call(this, nextMap);
            emitStudioEvent('studio-highlights', { highlights: this.playbackHighlights });
        },

        toggleVisibility(key) {
            if (!(key in this.visibility)) {
                return;
            }
            this.visibility[key] = !this.visibility[key];
            this.emitVisibility();
            if (
                (key === 'sheet' && this.visibility.sheet)
                || key === 'tabNoteNames'
                || key === 'tabButtonRows'
                || key === 'tabPullButtons'
                || key === 'tabMergedPushPull'
            ) {
                sheet?.scheduleRender(this.getRenderableAbc(), { force: true });
            }
        },

        emitVisibility() {
            emitStudioEvent('studio-visibility', { ...this.visibility });
        },

        exportMidi() {
            downloadMidi(this.events, this.bpm, 'accordion-studio.mid');
        },

        printSheet() {
            window.print();
        },
    };
}

export const createStudioEngine = studioEngine;
