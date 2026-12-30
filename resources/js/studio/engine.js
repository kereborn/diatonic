import abcjs from 'abcjs';
import { attachGlobalPlayer, downloadMidi } from './audio.js';
import { createSplitKeyBankState } from '../components/split-key-bank.js';
import { buildKeyIndex, resolveKeysForNote } from './keyIndex.js';
import { resolveEventBeats } from './timeline.js';
import { createScheduler, resolveEventPayload } from './scheduler.js';
import { createSheetController } from './sheetController.js';
import { applyTheme, bindLivewireSync, clampBpm, emitStudioEvent } from './events.js';
import { applyWTablature } from './w-tablature.js';
import { eventsToSeekAbc } from './seekStaffAbc.js';

export function studioEngine(initial = {}) {
    const player = attachGlobalPlayer();
    const bankState = createSplitKeyBankState(player);

    let keyIndex = { byId: new Map(), byPitch: new Map() };
    let unbindLivewire = null;
    let scheduler = null;
    let sheet = null;

    return {
        ...bankState,

        theme: localStorage.getItem('studio-theme') || 'system',
        abc: initial.abc ?? '',
        events: Array.isArray(initial.events) ? initial.events : [],
        bpm: Number(initial.bpm) || 120,
        _serverBpm: Number(initial.bpm) || 120,
        _bpmDirty: false,
        bellowsDirection: initial.bellowsDirection ?? 'push',
        keyOrientation: 'horizontal',
        buttonRowMap: initial.buttonRowMap ?? {},
        pullButtonRowMap: initial.pullButtonRowMap ?? {},

        isPlaying: false,
        isPaused: false,
        activeIndex: -1,
        seekVisualObj: null,

        visibility: {
            treble: true,
            bass: true,
            abc: true,
            sheet: true,
            labels: true,
            highlights: true,
            tabNoteNames: true,
            tabButtonRows: true,
            tabPullButtons: false,
            seekStaff: true,
        },

        init() {
            this.initBank();
            this.setTheme(this.theme);
            this.rebuildKeyIndex();

            sheet = createSheetController(() => this.$refs?.sheetCanvas, {
                getEvents: () => this.events,
                onNoteClick: (index) => this.jumpToEvent(index),
            });

            scheduler = createScheduler({
                getBpm: () => this.bpm,
                onEvent: ({ index, ev, gateMs }) => {
                    this.activeIndex = index;
                    const { highlights, voiceSpecs } = resolveEventPayload(
                        ev,
                        index,
                        (note) => this.resolveKeysForNote(note),
                    );
                    sheet.highlight(index);
                    this.syncSeekHighlight();
                    this.setPlaybackHighlights(highlights);
                    this.setPlaybackVoices(voiceSpecs, gateMs);
                },
                onStop: () => this.stop(),
            });

            this.$nextTick(() => {
                this.rebuildKeyIndex();
                sheet.render(this.getRenderableAbc(), { force: true });
                this.renderSeekStaff();
                this.emitVisibility();
            });

            unbindLivewire = bindLivewireSync(() => {
                window.requestAnimationFrame(() => {
                    this.rebuildKeyIndex();
                    sheet.reindex();
                });
                sheet.scheduleRender(this.getRenderableAbc(), { force: true });
                this.renderSeekStaff();
            });
        },

        destroy() {
            this.stop();
            this.destroyBank();
            sheet?.destroy();
            unbindLivewire?.();
            unbindLivewire = null;
        },

        setTheme(mode) {
            this.theme = applyTheme(mode);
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
                pullButtonRowMap: maps.pull,
            });
        },

        buildLiveButtonRowMaps() {
            const push = { ...(this.buttonRowMap || {}) };
            const pull = { ...(this.pullButtonRowMap || {}) };
            const buttons = document.querySelectorAll('.split-key[data-group="treble"][data-key]');

            for (const btn of buttons) {
                const rowMatch = String(btn.dataset.rank || '').match(/\d+/);
                const rowNum = rowMatch ? Number(rowMatch[0]) : 0;
                const index = Number(btn.dataset.index);
                if (rowNum <= 0 || !Number.isFinite(index)) continue;

                const code = `${index + 1}R${rowNum}`;
                const topPitch = String(btn.dataset.top || '').trim().toUpperCase();
                const bottomPitch = String(btn.dataset.bottom || '').trim().toUpperCase();

                if (topPitch && !push[topPitch]) push[topPitch] = code;
                if (bottomPitch && !pull[bottomPitch]) pull[bottomPitch] = code;
            }

            return { push, pull };
        },

        renderSheet({ force = true } = {}) {
            sheet?.render(this.getRenderableAbc(), { force });
        },

        renderSeekStaff() {
            const target = this.$refs?.seekCanvas || document.getElementById('seek-staff-canvas');
            if (!target) {
                return;
            }

            if (!this.visibility.seekStaff || !Array.isArray(this.events) || this.events.length === 0) {
                target.innerHTML = '';
                this.seekVisualObj = null;
                return;
            }

            const meterMatch = String(this.abc || '').match(/^M:\s*([^\r\n]+)/m);
            const keyMatch = String(this.abc || '').match(/^K:\s*([A-G][#b]?)/m);
            const meter = meterMatch ? meterMatch[1].trim() : '3/4';
            const key = keyMatch ? keyMatch[1].trim() : 'C';

            const seekAbc = eventsToSeekAbc(this.events, meter, key);
            if (!seekAbc) {
                target.innerHTML = '';
                this.seekVisualObj = null;
                return;
            }

            const tunes = abcjs.renderAbc(target, seekAbc, {
                responsive: 'resize',
                add_classes: true,
                staffwidth: Math.max(600, this.events.length * 28),
            });
            this.seekVisualObj = Array.isArray(tunes) ? (tunes[0] ?? null) : null;

            const noteElements = Array.from(target.querySelectorAll('svg .abcjs-note'));
            noteElements.forEach((noteEl, i) => {
                const eventIndex = Math.min(i, this.events.length - 1);
                noteEl.dataset.eventIndex = String(eventIndex);
                noteEl.addEventListener('click', () => this.jumpToEvent(eventIndex));
            });

            this.syncSeekHighlight();
        },

        syncSeekHighlight() {
            const target = this.$refs?.seekCanvas || document.getElementById('seek-staff-canvas');
            if (!target) {
                return;
            }

            target.querySelectorAll('.is-active-note').forEach((el) => {
                el.classList.remove('is-active-note');
            });

            if (this.activeIndex < 0) {
                return;
            }

            const activeNote = target.querySelector(`svg .abcjs-note[data-event-index="${this.activeIndex}"]`);
            if (activeNote) {
                activeNote.classList.add('is-active-note');
            }
        },

        sync(payload = {}) {
            let shouldRenderSheet = false;
            let shouldRenderSeek = false;

            if (typeof payload.abc === 'string') {
                this.abc = payload.abc;
                shouldRenderSheet = true;
                shouldRenderSeek = true;
                emitStudioEvent('studio-abc-change', { abc: this.abc });
            }

            if (payload.bellowsDirection !== undefined) {
                this.bellowsDirection = payload.bellowsDirection;
                shouldRenderSheet = true;
            }

            if (payload.buttonRowMap && typeof payload.buttonRowMap === 'object') {
                this.buttonRowMap = payload.buttonRowMap;
                shouldRenderSheet = true;
            }

            if (payload.pullButtonRowMap && typeof payload.pullButtonRowMap === 'object') {
                this.pullButtonRowMap = payload.pullButtonRowMap;
                shouldRenderSheet = true;
            }

            if (shouldRenderSheet) {
                sheet?.scheduleRender(this.getRenderableAbc(), { force: true });
            }

            if (Array.isArray(payload.events)) {
                this.events = payload.events;
                scheduler?.rebuildOffsets(this.events);
                shouldRenderSeek = true;
            }

            if (shouldRenderSeek) {
                this.$nextTick(() => this.renderSeekStaff());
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

        play() {
            if (this.events.length === 0 || (this.isPlaying && !this.isPaused)) {
                return;
            }
            const startIdx = this.activeIndex >= 0 && this.activeIndex < this.events.length
                ? this.activeIndex
                : 0;
            this.rebuildKeyIndex();
            this.isPlaying = true;
            this.isPaused = false;
            scheduler?.start(this.events, startIdx);
            this.syncSeekHighlight();
        },

        pause() {
            if (!this.isPlaying) {
                return;
            }
            scheduler?.stop();
            this.isPaused = true;
            this.isPlaying = false;
            this.clearPlaybackVoices();
            player.stopAll();
            sheet?.clearHighlight();
            this.syncSeekHighlight();
        },

        stop() {
            scheduler?.stop();
            this.isPlaying = false;
            this.isPaused = false;
            this.activeIndex = -1;
            this.clearPlaybackVoices();
            player.stopAll();
            sheet?.clearHighlight();
            this.syncSeekHighlight();
            this.setPlaybackHighlights({});
        },

        jumpToEvent(index) {
            const idx = Number(index);
            if (!Number.isInteger(idx) || idx < 0 || idx >= this.events.length) {
                return;
            }
            this.activeIndex = idx;
            this.rebuildKeyIndex();
            this.isPlaying = true;
            this.isPaused = false;
            scheduler?.start(this.events, idx);
            sheet?.highlight(idx);
            this.syncSeekHighlight();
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
            ) {
                sheet?.scheduleRender(this.getRenderableAbc(), { force: true });
            }
            if (key === 'seekStaff') {
                this.$nextTick(() => this.renderSeekStaff());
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

        setKeyOrientation(mode) {
            this.keyOrientation = mode === 'vertical' ? 'vertical' : 'horizontal';
            emitStudioEvent('studio-key-orientation', { orientation: this.keyOrientation });
        },
    };
}

export const createStudioEngine = studioEngine;
