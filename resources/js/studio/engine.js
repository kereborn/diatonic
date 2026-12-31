import { attachGlobalPlayer, downloadMidi } from '../audio/audio.js';
import { createSplitKeyBankState } from '../components/split-key-bank.js';
import { buildKeyIndex, resolveKeysForNote } from '../components/keyIndex.js';
import { buildBassMaps, buildLiveButtonRowMaps } from '../components/keyMaps.js';
import { resolveEventBeats } from './timeline.js';
import { createSheetController } from '../sheets/sheetController.js';
import { applyWTablature } from '../sheets/w-tablature.js';
import { createChordInputController } from '../chords/chordInput.js';
import { createTransport } from './transport.js';
import {
    applyTheme,
    bindAbcChangeListener,
    bindLivewireSync,
    clampBpm,
    emitStudioEvent,
} from '../components/events.js';

const ABC_EDITOR_SELECTOR =
    'textarea.abc-editor__textarea, textarea[name*="abc" i], textarea[wire\\:model*="abc" i], textarea[x-model*="abc" i], textarea.studio-abc-editor, .studio-abc-editor textarea, [data-abc-editor]';

const VALID_ROW_STYLES = ['superscript', 'chevrons', 'primes', 'bars', 'dots'];
const SHEET_VIS_KEYS = new Set(['sheet', 'tabNoteNames', 'tabButtonRows', 'tabPullButtons', 'tabMergedPushPull']);

export function studioEngine(initial = {}) {
    const player = attachGlobalPlayer();
    const bankState = createSplitKeyBankState(player);
    const initialBpm = Number(initial.bpm) || 120;

    let keyIndex = { byId: new Map(), byPitch: new Map() };
    let unbindLivewire = null;
    let unbindAbcChange = null;
    let sheet = null;
    let transport = null;
    let chordInput = null;

    return {
        ...bankState,

        theme: localStorage.getItem('studio-theme') || 'system',
        rowStyle: localStorage.getItem('studio-row-style') || 'primes',
        mode: initial.mode ?? 'studio',
        activeChord: 'C',
        abc: initial.abc ?? '',
        events: Array.isArray(initial.events) ? initial.events : [],
        bpm: initialBpm,
        _serverBpm: initialBpm,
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

            sheet = createSheetController(() => this.$refs?.sheetCanvas, {
                getEvents: () => this.events,
                onNoteClick: (i, _el, e) => (e?.shiftKey ? this.setLoopPoint(i) : this.jumpToEvent(i)),
            });

            transport = createTransport(this, player, () => sheet);
            chordInput = createChordInputController(this, ABC_EDITOR_SELECTOR);

            this.$nextTick(() => {
                this.rebuildKeyIndex();
                sheet.render(this.getRenderableAbc(), { force: true });
                sheet.highlightLoop(this.loopStart, this.loopEnd);
                this.emitVisibility();
            });

            unbindLivewire = bindLivewireSync(() => {
                window.requestAnimationFrame(() => { this.rebuildKeyIndex(); sheet.reindex(); });
                sheet.scheduleRender(this.getRenderableAbc(), { force: true });
            });

            unbindAbcChange = bindAbcChangeListener(() => {
                const scope = this.$root ?? document;
                return this.$refs?.abcEditor ?? scope.querySelector(ABC_EDITOR_SELECTOR);
            });

            chordInput.bind();
        },

        destroy() {
            transport?.destroy();
            chordInput?.destroy();
            this.destroyBank();
            sheet?.destroy();
            unbindLivewire?.();
            unbindAbcChange?.();
            unbindLivewire = unbindAbcChange = sheet = transport = chordInput = null;
        },

        setTheme(mode) { this.theme = applyTheme(mode); },
        setKeyOrientation(mode) {
            this.keyOrientation = mode === 'vertical' ? 'vertical' : 'horizontal';
            emitStudioEvent('studio-key-orientation', { orientation: this.keyOrientation });
        },
        setRowStyle(mode) {
            this.rowStyle = VALID_ROW_STYLES.includes(mode) ? mode : 'primes';
            localStorage.setItem('studio-row-style', this.rowStyle);
            sheet?.scheduleRender(this.getRenderableAbc(), { force: true });
        },

        rebuildKeyIndex() { keyIndex = buildKeyIndex(document); },
        rebuildSchedulerOffsets(events) { transport?.rebuildOffsets(events); },
        resolveKeysForNote(note) {
            if (keyIndex.byId.size === 0) this.rebuildKeyIndex();
            return resolveKeysForNote(note, keyIndex, document);
        },

        getRenderableAbc() {
            if (typeof this.abc !== 'string' || !this.abc.trim()) return '';
            const rowMaps = buildLiveButtonRowMaps(this.buttonRowMap, this.pullButtonRowMap);
            const bassMaps = buildBassMaps();
            return applyWTablature(this.abc, rowMaps.push, {
                showNotes: Boolean(this.visibility.tabNoteNames),
                showButtonRows: Boolean(this.visibility.tabButtonRows),
                showPullButtons: Boolean(this.visibility.tabPullButtons),
                mergedPushPull: Boolean(this.visibility.tabMergedPushPull),
                pullButtonRowMap: rowMaps.pull,
                chordDirectionMap: bassMaps.dir,
                bassAvailabilityMap: bassMaps.avail,
                defaultDirection: this.bellowsDirection || 'pull',
                rowStyle: this.rowStyle,
            });
        },

        renderSheet({ force = true } = {}) { sheet?.render(this.getRenderableAbc(), { force }); },
        scheduleSheetRender(_abc = null, { force = true } = {}) { sheet?.scheduleRender(this.getRenderableAbc(), { force }); },
        resolveEventBeats,

        handleChordKeydown() {},
        selectChordRoot(letter, accidental = '') { chordInput?.selectRoot(letter, accidental); },

        sync(payload = {}) {
            let render = false;
            if (typeof payload.abc === 'string') {
                this.abc = payload.abc;
                render = true;
                emitStudioEvent('studio-abc-change', { abc: this.abc });
            }
            for (const key of ['bellowsDirection', 'buttonRowMap', 'pullButtonRowMap']) {
                if (payload[key] != null) { this[key] = payload[key]; render = true; }
            }
            if (render) sheet?.scheduleRender(this.getRenderableAbc(), { force: true });

            if (Array.isArray(payload.events)) {
                this.events = payload.events;
                transport?.rebuildOffsets(this.events);
            }
            if (payload.bpm != null && Number.isFinite(Number(payload.bpm))) {
                const incoming = Number(payload.bpm);
                const changed = incoming !== this._serverBpm;
                this._serverBpm = incoming;
                if (!this._bpmDirty || changed) {
                    this.bpm = clampBpm(incoming, this._serverBpm || 120);
                    this._bpmDirty = false;
                }
            }

            this.$nextTick(() => { this.rebuildKeyIndex(); sheet?.reindex(); });
            emitStudioEvent('studio-engine-sync', { abc: this.abc, events: this.events, bpm: this.bpm });
        },

        setBpm(rawValue) {
            if (this.isPlaying && this.activeIndex >= 0) transport?.reanchor(this.activeIndex);
            this.bpm = clampBpm(rawValue, this._serverBpm || 120);
            this._bpmDirty = true;
        },

        play: () => transport?.play(),
        pause: () => transport?.pause(),
        stop: () => transport?.stop(),
        jumpToEvent: (i) => transport?.jumpToEvent(i),
        setLoopPoint: (i) => transport?.setLoopPoint(i),
        toggleLoop: () => transport?.toggleLoop(),
        clearLoop: () => transport?.clearLoop(),

        setPlaybackHighlights(nextMap = {}) {
            bankState.setPlaybackHighlights.call(this, nextMap);
            emitStudioEvent('studio-highlights', { highlights: this.playbackHighlights });
        },

        toggleVisibility(key) {
            if (!(key in this.visibility)) return;
            this.visibility[key] = !this.visibility[key];
            this.emitVisibility();
            if (SHEET_VIS_KEYS.has(key) && (key !== 'sheet' || this.visibility.sheet)) {
                sheet?.scheduleRender(this.getRenderableAbc(), { force: true });
            }
        },

        emitVisibility() { emitStudioEvent('studio-visibility', { ...this.visibility }); },
        exportMidi() { downloadMidi(this.events, this.bpm, 'accordion-studio.mid'); },
        printSheet() { window.print(); },
    };
}

export const createStudioEngine = studioEngine;
