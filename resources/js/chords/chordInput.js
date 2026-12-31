import { buildChordArpeggioAbc } from './chord-arpeggios.js';
import { emitStudioEvent } from '../components/events.js';

export function createChordInputController(engine, editorSelector) {
    let pendingRoot = null;
    let pendingTimer = null;
    let boundKeydown = null;

    const clearTimer = () => {
        if (pendingTimer !== null) {
            window.clearTimeout(pendingTimer);
            pendingTimer = null;
        }
    };

    const flush = (acc = '') => {
        clearTimer();
        const letter = pendingRoot;
        pendingRoot = null;
        if (letter) selectRoot(letter, acc);
    };

    const onKeydown = (e) => {
        if (engine.mode !== 'chords' || e.metaKey || e.ctrlKey) return;
        if (
            e.target instanceof HTMLElement
            && e.target.closest('input, textarea, select, [contenteditable="true"], .studio-abc-editor, .abc-editor__textarea')
        ) {
            return;
        }

        const key = String(e.key || '');
        const lower = key.toLowerCase();

        if (/^[a-g]$/i.test(lower)) {
            e.preventDefault();
            flush('');
            const mod = e.shiftKey ? '#' : (e.altKey ? 'b' : '');
            if (mod) return selectRoot(lower.toUpperCase(), mod);
            pendingRoot = lower.toUpperCase();
            pendingTimer = window.setTimeout(() => flush(''), 600);
        } else if ((key === '#' || lower === 'b') && pendingRoot) {
            e.preventDefault();
            flush(key === '#' ? '#' : 'b');
        }
    };

    function selectRoot(letter, accidental = '') {
        const built = buildChordArpeggioAbc(letter, accidental);
        if (!built) return;

        Object.assign(engine, {
            activeChord: built.chord,
            abc: built.abc,
            events: built.events,
            activeIndex: -1,
        });
        engine.rebuildSchedulerOffsets?.(built.events);

        const scope = engine.$root ?? document;
        const editorEl = engine.$refs?.abcEditor ?? scope.querySelector(editorSelector);
        if (editorEl instanceof HTMLTextAreaElement || editorEl instanceof HTMLInputElement) {
            editorEl.value = built.abc;
            editorEl.dispatchEvent(new Event('input', { bubbles: true }));
            editorEl.dispatchEvent(new Event('change', { bubbles: true }));
        }

        const wire = engine.$wire;
        if (wire && typeof wire.set === 'function' && Object.prototype.hasOwnProperty.call(wire, 'abc')) {
            wire.set('abc', built.abc, false);
        }

        engine.scheduleSheetRender(built.abc, { force: true });
        emitStudioEvent('studio-abc-change', {
            abc: built.abc,
            chord: built.chord,
            events: built.events,
            force: true,
        });
    }

    return {
        bind() {
            if (engine.mode !== 'chords' || boundKeydown) return;
            boundKeydown = onKeydown;
            window.addEventListener('keydown', boundKeydown);
        },
        selectRoot,
        destroy() {
            clearTimer();
            if (boundKeydown) {
                window.removeEventListener('keydown', boundKeydown);
                boundKeydown = null;
            }
        },
    };
}
