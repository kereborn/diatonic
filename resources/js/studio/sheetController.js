import abcjs from 'abcjs';

function isNoteElement(el) {
    if (!el || !el.classList) return false;
    return el.classList.contains('abcjs-note')
        || Array.from(el.classList).some((c) => /^abcjs-n\d+$/.test(c));
}

function findNoteElements(container) {
    if (!container) return [];
    const svg = container.querySelector('svg');
    if (!svg) return [];

    const candidates = Array.from(svg.querySelectorAll('g, path, ellipse, circle, use, rect'))
        .filter((el) => isNoteElement(el));

    const deduped = [];
    for (const el of candidates) {
        if (deduped.some((existing) => existing.contains(el) || el.contains(existing))) {
            continue;
        }
        deduped.push(el);
    }

    return deduped;
}

function resolveEventIndexFromAbcElem(abcElem, events = [], noteElements = [], targetEl = null) {
    if (!Array.isArray(events) || events.length === 0) return -1;

    if (targetEl?.dataset?.eventIndex !== undefined) {
        const stamped = Number(targetEl.dataset.eventIndex);
        if (Number.isInteger(stamped) && stamped >= 0 && stamped < events.length) {
            return stamped;
        }
    }

    const startChar = Number(abcElem?.startChar);
    if (Number.isFinite(startChar)) {
        const exact = events.findIndex((ev) => {
            const s = Number(ev?.startChar ?? ev?.charStart ?? ev?.start);
            const e = Number(ev?.endChar ?? ev?.charEnd ?? ev?.end);
            return Number.isFinite(s) && Number.isFinite(e) && startChar >= s && startChar < e;
        });
        if (exact >= 0) return exact;
    }

    const domIdx = noteElements.indexOf(targetEl);
    if (domIdx >= 0) {
        return Math.min(domIdx, events.length - 1);
    }

    return -1;
}

export function createSheetController(getContainer, options = {}) {
    let lastAbc = '';
    let visualObjs = [];
    let noteElements = [];
    let scheduledFrame = null;
    let onNoteClick = typeof options.onNoteClick === 'function' ? options.onNoteClick : null;
    let getEvents = typeof options.getEvents === 'function' ? options.getEvents : () => [];

    function clearHighlight() {
        const container = getContainer?.();
        if (!container) return;
        container.querySelectorAll('.is-active-note, .studio-sheet-active').forEach((el) => {
            el.classList.remove('is-active-note', 'studio-sheet-active');
        });
    }

    function highlight(index) {
        clearHighlight();
        if (!Number.isInteger(index) || index < 0) return;

        const container = getContainer?.();
        if (!container) return;

        const stamped = container.querySelector(`[data-event-index="${index}"]`);
        if (stamped) {
            stamped.classList.add('is-active-note', 'studio-sheet-active');
            return;
        }

        const fallback = noteElements[index];
        if (fallback) {
            fallback.classList.add('is-active-note', 'studio-sheet-active');
        }
    }

    function reindex() {
        const container = getContainer?.();
        if (!container) {
            noteElements = [];
            return;
        }

        const events = getEvents() || [];
        noteElements = findNoteElements(container);

        noteElements.forEach((el, idx) => {
            const eventIndex = Math.min(idx, Math.max(0, events.length - 1));
            el.dataset.eventIndex = String(eventIndex);
            el.style.cursor = 'pointer';

            if (el.dataset.studioClickBound === '1') return;
            el.dataset.studioClickBound = '1';

            el.addEventListener('click', (event) => {
                event.stopPropagation();
                const resolved = resolveEventIndexFromAbcElem(null, events, noteElements, el);
                if (resolved >= 0) {
                    onNoteClick?.(resolved, null, event);
                }
            });
        });
    }

    function render(abc, { force = false } = {}) {
        const container = getContainer?.();
        if (!container) return;

        const normalized = typeof abc === 'string' ? abc : '';
        if (!normalized.trim()) {
            container.innerHTML = '';
            lastAbc = '';
            visualObjs = [];
            noteElements = [];
            return;
        }

        if (!force && normalized === lastAbc && container.querySelector('svg')) {
            reindex();
            return;
        }

        lastAbc = normalized;
        visualObjs = abcjs.renderAbc(container, normalized, {
            responsive: 'resize',
            add_classes: true,
            clickListener: (abcElem, _tuneNumber, _classes, _analysis, _drag, mouseEvent) => {
                const events = getEvents() || [];
                const targetEl = mouseEvent?.target?.closest?.('.abcjs-note, [class*="abcjs-n"]')
                    || mouseEvent?.target
                    || null;
                const index = resolveEventIndexFromAbcElem(abcElem, events, noteElements, targetEl);
                if (index >= 0) {
                    onNoteClick?.(index, abcElem, mouseEvent);
                }
            },
        });

        reindex();
    }

    function scheduleRender(abc, { force = false } = {}) {
        if (scheduledFrame !== null) {
            window.cancelAnimationFrame(scheduledFrame);
        }
        scheduledFrame = window.requestAnimationFrame(() => {
            scheduledFrame = null;
            render(abc, { force });
        });
    }

    function setCallbacks(next = {}) {
        if (typeof next.onNoteClick === 'function') {
            onNoteClick = next.onNoteClick;
        }
        if (typeof next.getEvents === 'function') {
            getEvents = next.getEvents;
        }
    }

    function destroy() {
        if (scheduledFrame !== null) {
            window.cancelAnimationFrame(scheduledFrame);
            scheduledFrame = null;
        }
        const container = getContainer?.();
        if (container) {
            container.innerHTML = '';
        }
        lastAbc = '';
        visualObjs = [];
        noteElements = [];
    }

    return {
        render,
        scheduleRender,
        highlight,
        clearHighlight,
        reindex,
        setCallbacks,
        destroy,
    };
}
