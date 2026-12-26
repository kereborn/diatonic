import { attachGlobalPlayer, downloadMidi } from './audio.js';
import { createSplitKeyBankState } from '../components/split-key-bank.js';

const ENHARMONIC_ROOTS = {
    Db: 'C#',
    Eb: 'D#',
    Gb: 'F#',
    Ab: 'G#',
    Bb: 'A#',
    'E#': 'F',
    'B#': 'C',
    Cb: 'B',
    Fb: 'E',
};

function normalizeGroup(raw) {
    const v = String(raw ?? 'treble').trim().toLowerCase();
    if (v === 'bass' || v === 'left' || v === 'l' || v === 'chord' || v === 'chords') {
        return 'bass';
    }
    return 'treble';
}

function normalizeDirection(raw) {
    const v = String(raw ?? 'push').trim().toLowerCase();
    if (v === 'pull' || v === 'close' || v === 'out' || v === '-') {
        return 'pull';
    }
    return 'push';
}

function parseRatioToken(token) {
    if (typeof token !== 'string') {
        return null;
    }
    const m = token.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    if (!m) {
        return null;
    }
    const num = Number(m[1]);
    const den = Number(m[2]);
    return Number.isFinite(num) && Number.isFinite(den) && den > 0 ? num / den : null;
}

function parseBeatValue(raw, fallback = 1) {
    if (typeof raw === 'number') {
        return Number.isFinite(raw) && raw > 0 ? raw : fallback;
    }
    if (typeof raw === 'string') {
        const ratio = parseRatioToken(raw);
        if (ratio !== null) {
            return ratio;
        }
        const num = Number(raw.trim());
        return Number.isFinite(num) && num > 0 ? num : fallback;
    }
    return fallback;
}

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
        keyOrientation: 'horizontal',

        isPlaying: false,
        isPaused: false,
        activeIndex: -1,
        _schedulerTimer: null,
        _abcRenderTimer: null,
        _sheetNoteGroups: [],
        _sheetVisualObj: null,
        _lastRenderedAbc: null,
        _onLivewireUpdate: null,
        _keyById: new Map(),
        _keyByPitch: new Map(),

        _timelineOffsets: [],
        _timelineStartPerf: 0,
        _timelineStartBeat: 0,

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
            this.rebuildKeyIndex();

            this.$nextTick(() => {
                this.rebuildKeyIndex();
                this.renderSheet(this.abc, { force: true });
                this.emitVisibility();
            });

            this._onLivewireUpdate = () => {
                window.requestAnimationFrame(() => {
                    this.rebuildKeyIndex();
                    this._indexSheetNotes();
                });
                this.scheduleSheetRender(this.abc, { force: true });
            };
            window.addEventListener('livewire:navigated', this._onLivewireUpdate);
            document.addEventListener('livewire:morph', this._onLivewireUpdate);
            document.addEventListener('livewire:morphed', this._onLivewireUpdate);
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
            if (this._abcRenderTimer !== null) {
                window.clearTimeout(this._abcRenderTimer);
                this._abcRenderTimer = null;
            }
            if (this._onLivewireUpdate) {
                window.removeEventListener('livewire:navigated', this._onLivewireUpdate);
                document.removeEventListener('livewire:morph', this._onLivewireUpdate);
                document.removeEventListener('livewire:morphed', this._onLivewireUpdate);
                this._onLivewireUpdate = null;
            }
        },

        normalizePitchToken(pitch) {
            if (typeof pitch !== 'string') {
                return '';
            }
            const trimmed = pitch
                .replace(/\u266f/g, '#')
                .replace(/\u266d/g, 'b')
                .trim();
            if (!trimmed) {
                return '';
            }
            const match = trimmed.match(/^([A-Ga-g])([#b]?)(-?\d+)$/);
            if (!match) {
                return trimmed;
            }
            const root = `${match[1].toUpperCase()}${match[2]}`;
            const normalizedRoot = ENHARMONIC_ROOTS[root] ?? root;
            return `${normalizedRoot}${match[3]}`;
        },

        rebuildKeyIndex() {
            const byId = new Map();
            const byPitch = new Map();
            const buttons = document.querySelectorAll('button.split-key[data-key]');

            for (const btn of buttons) {
                if (btn.dataset.empty === 'true') {
                    continue;
                }
                const key = (btn.dataset.key ?? btn.id ?? '').trim();
                if (!key) {
                    continue;
                }
                const group = normalizeGroup(btn.dataset.group);
                const kind = btn.dataset.kind ?? 'note';
                const top = (btn.dataset.top ?? '').trim();
                const bottom = (btn.dataset.bottom ?? '').trim();

                byId.set(key, { key, group, kind, top, bottom, el: btn });

                const addPitch = (dir, raw) => {
                    const norm = this.normalizePitchToken(raw);
                    if (!norm) {
                        return;
                    }
                    const pKey = `${group}:${dir}:${norm}`;
                    const list = byPitch.get(pKey) ?? [];
                    if (!list.includes(key)) {
                        list.push(key);
                    }
                    byPitch.set(pKey, list);
                };

                addPitch('push', top);
                addPitch('pull', bottom);
            }

            this._keyById = byId;
            this._keyByPitch = byPitch;
        },

        resolveKeysForNote(note) {
            const dir = normalizeDirection(note?.direction);
            const group = normalizeGroup(note?.voice ?? note?.group);
            const kind = note?.kind ?? 'note';
            const rawPitch = String(note?.note ?? note?.value ?? '').trim();
            const normPitch = this.normalizePitchToken(rawPitch);

            if (this._keyById.size === 0) {
                this.rebuildKeyIndex();
            }

            let matchedKeys = [];
            if (normPitch) {
                matchedKeys = [...(this._keyByPitch.get(`${group}:${dir}:${normPitch}`) ?? [])];
                if (matchedKeys.length === 0) {
                    const otherDir = dir === 'push' ? 'pull' : 'push';
                    matchedKeys = [...(this._keyByPitch.get(`${group}:${otherDir}:${normPitch}`) ?? [])];
                }
            }

            if (matchedKeys.length === 0 && kind === 'chord' && note?.key) {
                const candidateKey = String(note.key).trim();
                if (this._keyById.has(candidateKey) || document.getElementById(candidateKey)) {
                    matchedKeys = [candidateKey];
                }
            }

            return {
                keys: matchedKeys,
                dir,
                group,
                kind,
                value: rawPitch,
            };
        },

        sync(payload = {}) {
            if (typeof payload.abc === 'string') {
                this.abc = payload.abc;
                this.scheduleSheetRender(this.abc);
                window.dispatchEvent(new CustomEvent('studio-abc-change', { detail: { abc: this.abc } }));
            }

            if (Array.isArray(payload.events)) {
                this.events = payload.events;
                this._rebuildTimelineOffsets();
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

            this.$nextTick(() => this.rebuildKeyIndex());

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
            const nextBpm = this._clampBpm(rawValue);
            if (this.isPlaying && this.activeIndex >= 0) {
                const currentBeat = this._timelineOffsets[this.activeIndex]?.startBeat ?? 0;
                this._timelineStartPerf = performance.now();
                this._timelineStartBeat = currentBeat;
            }
            this.bpm = nextBpm;
            this._bpmDirty = true;
        },

        resolveEventBeats(ev) {
            if (!ev || typeof ev !== 'object') {
                return 1;
            }
            const mult = parseBeatValue(ev.tupletMultiplier ?? ev.tuplet?.multiplier, 1);
            const notes = Array.isArray(ev.notes) ? ev.notes : [];
            const maxNoteBeats = notes.reduce((m, n) => {
                const b = parseBeatValue(n?.beats, 0);
                return Math.max(m, b);
            }, 0);

            const rawCandidate = ev.beats
                ?? ev.durationBeats
                ?? (maxNoteBeats > 0 ? maxNoteBeats : null)
                ?? ev.duration
                ?? ev.length
                ?? 1;

            const baseBeats = parseBeatValue(rawCandidate, 1);
            return ev.beats !== undefined || ev.durationBeats !== undefined
                ? baseBeats
                : baseBeats * mult;
        },

        _rebuildTimelineOffsets() {
            const offsets = [];
            let cursor = 0;

            for (let i = 0; i < this.events.length; i++) {
                const ev = this.events[i];
                const beats = this.resolveEventBeats(ev);
                offsets.push({ startBeat: cursor, beats, endBeat: cursor + beats });
                cursor += beats;
            }

            this._timelineOffsets = offsets;
        },

        play() {
            if (this.events.length === 0) {
                return;
            }
            if (this.isPlaying && !this.isPaused) {
                return;
            }

            this.rebuildKeyIndex();
            this._rebuildTimelineOffsets();
            this.clearScheduler();
            this.isPlaying = true;
            this.isPaused = false;

            const startIdx = this.activeIndex >= 0 && this.activeIndex < this.events.length
                ? this.activeIndex
                : 0;

            const startBeat = this._timelineOffsets[startIdx]?.startBeat ?? 0;
            this._timelineStartPerf = performance.now();
            this._timelineStartBeat = startBeat;

            this._scheduleEvent(startIdx);
        },

        pause() {
            if (!this.isPlaying) {
                return;
            }
            this.clearScheduler();
            this.isPaused = true;
            this.isPlaying = false;
            this.clearPlaybackVoices();
            player.stopAll();
            this.clearSheetHighlight();
        },

        stop() {
            this.clearScheduler();
            this.isPlaying = false;
            this.isPaused = false;
            this.activeIndex = -1;
            this._timelineStartPerf = 0;
            this._timelineStartBeat = 0;
            this.clearPlaybackVoices();
            player.stopAll();
            this.clearSheetHighlight();
            this.setPlaybackHighlights({});
        },

        jumpToEvent(index) {
            const idx = Number(index);
            if (!Number.isInteger(idx) || idx < 0 || idx >= this.events.length) {
                return;
            }
            this.rebuildKeyIndex();
            this._rebuildTimelineOffsets();
            this.clearScheduler();
            this.isPlaying = true;
            this.isPaused = false;

            const startBeat = this._timelineOffsets[idx]?.startBeat ?? 0;
            this._timelineStartPerf = performance.now();
            this._timelineStartBeat = startBeat;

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

            if (this._timelineOffsets.length !== this.events.length) {
                this._rebuildTimelineOffsets();
            }

            this.activeIndex = index;
            const ev = this.events[index];
            const slot = this._timelineOffsets[index] ?? { startBeat: 0, beats: 1, endBeat: 1 };
            const msPerBeat = 60_000 / this.bpm;
            const stepMs = Math.max(40, slot.beats * msPerBeat);
            const gateMs = ev?.tie ? Math.round(stepMs) : Math.max(40, Math.round(stepMs * 0.88));

            const nextHighlights = {};
            const voiceSpecs = [];
            const notes = Array.isArray(ev?.notes) ? ev.notes : [];

            notes.forEach((note, nIdx) => {
                const coupled = this.resolveKeysForNote(note);
                for (const key of coupled.keys) {
                    nextHighlights[key] = coupled.dir;
                }
                if (coupled.value) {
                    voiceSpecs.push({
                        id: `${index}:${nIdx}:${coupled.keys[0] ?? coupled.group}`,
                        value: coupled.value,
                        direction: coupled.dir,
                        group: coupled.group,
                        kind: coupled.kind,
                    });
                }
            });

            this.highlightSheetNote(index, notes);
            this.setPlaybackHighlights(nextHighlights);
            this.setPlaybackVoices(voiceSpecs, gateMs);

            const nextSlot = this._timelineOffsets[index + 1];
            const targetBeat = nextSlot ? nextSlot.startBeat : slot.endBeat;
            const targetElapsedMs = (targetBeat - this._timelineStartBeat) * msPerBeat;
            const actualElapsedMs = performance.now() - this._timelineStartPerf;
            const delayMs = Math.max(0, targetElapsedMs - actualElapsedMs);

            this._schedulerTimer = window.setTimeout(() => {
                this._scheduleEvent(index + 1);
            }, delayMs);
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
                const visualObjs = renderAbc(target, abcText, {
                    responsive: 'resize',
                    add_classes: true,
                });
                this._sheetVisualObj = Array.isArray(visualObjs) ? visualObjs[0] ?? null : null;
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
