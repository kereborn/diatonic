import { buildMidiBytes, expandEventMidis, parseBassLabelToMidis } from './studio/midi.js';
import { ReedSynth } from './studio/reed-synth.js';
import {
    applyDomHighlights,
    broadcastHighlights,
    resolveButtonKey,
} from './studio/highlights.js';

export { buildMidiBytes, chordLabelToMidis } from './studio/midi.js';

export function registerStudioEngine() {
    window.studioEngine = function studioEngine(config) {
        return {
            abc: config?.abc || '',
            events: Array.isArray(config?.events) ? config.events : [],
            bpm: Number(config?.bpm) || 110,
            playing: false,
            activeIndex: -1,
            highlightedKeys: {},
            manualHighlightTimer: null,
            timerId: null,
            timingCallbacks: null,
            visualObj: null,
            abcjsModule: null,
            renderSeq: 0,
            synth: new ReedSynth(),
            _onHighlights: null,
            _onPlayNote: null,

            init() {
                this.renderSheet();

                this._onHighlights = (e) => {
                    const next = e.detail?.highlights ?? {};
                    this.highlightedKeys = { ...next };
                    applyDomHighlights(next, this.$el ?? document);
                };
                this._onPlayNote = (e) => {
                    const { label, voice, direction, keyId } = e.detail || {};
                    this.playNote(label, voice, direction, keyId);
                };

                window.addEventListener('studio-highlights', this._onHighlights);
                window.addEventListener('studio-play-note', this._onPlayNote);
            },

            destroy() {
                this.stop();
                if (this._onHighlights) {
                    window.removeEventListener('studio-highlights', this._onHighlights);
                }
                if (this._onPlayNote) {
                    window.removeEventListener('studio-play-note', this._onPlayNote);
                }
            },

            sync(next) {
                if (!next || typeof next !== 'object') return;
                const nextAbc = next.abc || '';
                const abcChanged = nextAbc !== this.abc;
                this.abc = nextAbc;
                if (Array.isArray(next.events) && (next.events.length > 0 || !this.playing)) {
                    this.events = next.events;
                }
                this.bpm = Number(next.bpm) || 110;
                if (abcChanged) {
                    this.stop();
                    this.renderSheet();
                }
            },

            pressButton({
                            voice = 'treble',
                            direction = 'push',
                            label = null,
                            keyId = null,
                            midi = null,
                            durationSec = 0.35,
                            merge = false,
                            commit = true,
                        }) {
                const normalizedVoice = String(voice).toLowerCase() === 'bass' ? 'bass' : 'treble';
                const normalizedDir = direction === 'pull' ? 'pull' : 'push';

                let midis = [];
                if (Number.isInteger(midi) && midi >= 0 && midi <= 127) {
                    midis = [midi];
                } else if (label && label !== '—') {
                    midis = normalizedVoice === 'bass'
                        ? parseBassLabelToMidis(label)
                        : expandEventMidis({ notes: [{ note: label, voice: normalizedVoice }] });
                }

                if (midis.length) {
                    this.synth.playMidis([...new Set(midis)], durationSec, normalizedVoice);
                }

                if (!keyId) return null;

                const base = merge ? { ...this.highlightedKeys } : {};
                base[keyId] = normalizedDir;
                this.highlightedKeys = base;

                if (commit) {
                    applyDomHighlights(this.highlightedKeys, this.$el ?? document);
                    broadcastHighlights(this.highlightedKeys);
                }

                if (!this.playing) {
                    if (this.manualHighlightTimer !== null) {
                        window.clearTimeout(this.manualHighlightTimer);
                    }
                    this.manualHighlightTimer = window.setTimeout(() => {
                        if (!this.playing) {
                            this.highlightedKeys = {};
                            applyDomHighlights({}, this.$el ?? document);
                            broadcastHighlights({});
                        }
                    }, 320);
                }

                return keyId;
            },

            playNote(label, voice = 'treble', direction = 'push', keyId = null) {
                if (!label || label === '—') return;
                this.pressButton({
                    voice,
                    direction,
                    label,
                    keyId,
                    durationSec: voice === 'bass' ? 0.4 : 0.35,
                    merge: false,
                    commit: true,
                });
            },

            playEvent(index) {
                const ev = this.events[index];
                if (!ev) return;

                this.activeIndex = index;
                const beatSec = 60 / Math.max(40, Math.min(240, this.bpm));
                const durationSec = Math.max(0.08, (Number(ev.beats) || 1) * beatSec * 0.85);

                const eventHighlights = {};
                const notes = Array.isArray(ev.notes) ? ev.notes : [];
                const root = this.$el ?? document;

                for (const n of notes) {
                    const voice = String(n.voice ?? 'treble').toLowerCase() === 'bass' ? 'bass' : 'treble';
                    const direction = (n.direction && n.direction !== 'unmapped')
                        ? n.direction
                        : (ev.direction && ev.direction !== 'unmapped' ? ev.direction : 'push');
                    const label = n.note ?? n.chord ?? n.label ?? null;
                    const keyId = resolveButtonKey({ ...n, voice, direction, note: label }, root);

                    let midis = [];
                    if (Number.isInteger(n.midi) && n.midi >= 0 && n.midi <= 127) {
                        midis = [n.midi];
                    } else if (label && label !== '—') {
                        midis = voice === 'bass'
                            ? parseBassLabelToMidis(label)
                            : expandEventMidis({ notes: [{ note: label, voice }] });
                    }
                    if (midis.length) {
                        this.synth.playMidis([...new Set(midis)], durationSec, voice);
                    }
                    if (keyId) {
                        eventHighlights[keyId] = direction;
                    }
                }

                this.highlightedKeys = eventHighlights;
                applyDomHighlights(eventHighlights, root);
                broadcastHighlights(eventHighlights);

                const primary = notes[0] ?? null;
                window.dispatchEvent(new CustomEvent('accordion-key-press', {
                    detail: {
                        id: `abc-${index}`,
                        direction: primary?.direction ?? 'push',
                        note: primary?.note ?? null,
                    },
                }));
            },

            applyEventAtIndex(index) {
                this.playEvent(index);
            },

            togglePlay() {
                this.playing ? this.stop() : this.play();
            },

            play() {
                const events = Array.isArray(this.events) ? this.events : [];
                if (!events.length) return;

                this.stop();
                this.playing = true;
                this.synth.ensureContext();

                let i = 0;
                const step = () => {
                    if (!this.playing || i >= events.length) {
                        this.stop();
                        return;
                    }
                    this.playEvent(i);
                    const beats = Number(events[i]?.beats) || 1;
                    const ms = Math.max(
                        120,
                        Math.round((beats * 60_000) / Math.max(40, Math.min(240, this.bpm))),
                    );
                    i += 1;
                    this.timerId = window.setTimeout(step, ms);
                };

                step();
            },

            stop() {
                if (this.timingCallbacks) {
                    this.timingCallbacks.stop?.();
                    this.timingCallbacks = null;
                }
                if (this.timerId !== null) {
                    window.clearTimeout(this.timerId);
                    this.timerId = null;
                }
                if (this.manualHighlightTimer !== null) {
                    window.clearTimeout(this.manualHighlightTimer);
                    this.manualHighlightTimer = null;
                }
                this.synth.stopAll();
                this.clearCursorMarks();
                this.playing = false;
                this.activeIndex = -1;
                this.highlightedKeys = {};
                applyDomHighlights({}, this.$el ?? document);
                broadcastHighlights({});
            },

            async renderSheet() {
                const target = this.$refs?.sheetCanvas;
                if (!target) return;

                const seq = ++this.renderSeq;
                if (!this.abcjsModule) {
                    const mod = await import('abcjs');
                    this.abcjsModule = mod.default ?? mod;
                }

                if (seq !== this.renderSeq) return;

                const rendered = this.abcjsModule.renderAbc(target, this.abc, {
                    responsive: 'resize',
                    staffwidth: 820,
                });
                this.visualObj = rendered?.[0] ?? null;
            },

            clearCursorMarks() {
                const target = this.$refs?.sheetCanvas;
                if (!target) return;
                target.querySelectorAll('.abcjs-cursor-active').forEach((el) => {
                    el.classList.remove('abcjs-cursor-active');
                });
            },

            markElements(elements) {
                this.clearCursorMarks();
                if (!Array.isArray(elements)) return;
                for (const group of elements) {
                    if (!Array.isArray(group)) continue;
                    for (const el of group) {
                        el?.classList?.add('abcjs-cursor-active');
                    }
                }
            },

            exportMidi() {
                const bytes = buildMidiBytes(this.events, this.bpm);
                const blob = new Blob([bytes], { type: 'audio/midi' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'accordion-arrangement.mid';
                a.click();
                URL.revokeObjectURL(url);
            },

            printSheet() {
                window.print();
            },

            importFile(event) {
                const input = event.target;
                const file = input.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                    this.$wire.loadAbcFile(String(reader.result || ''));
                    input.value = '';
                };
                reader.readAsText(file);
            },
        };
    };
}
