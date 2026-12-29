import {
    clearSheetHighlight,
    highlightSheetNote,
    indexSheetNotes,
    renderAbcToCanvas,
} from './sheetRenderer.js';

export function createSheetController(getCanvas) {
    const state = { current: null, lastAbc: null };
    let groups = [];
    let renderTimer = null;

    const getSvg = () => getCanvas()?.querySelector('svg') ?? null;

    const reindex = () => {
        groups = indexSheetNotes(getSvg(), state.current);
    };

    const render = (source, options = {}) => {
        const attempt = Number(options?.attempt ?? 0);
        const target = getCanvas();

        if (!target || !target.isConnected) {
            if (attempt < 10) {
                window.requestAnimationFrame(() => render(source, { ...options, attempt: attempt + 1 }));
            }
            return;
        }

        if (target.getBoundingClientRect().width <= 0 && attempt < 12) {
            window.requestAnimationFrame(() => render(source, { ...options, attempt: attempt + 1 }));
            return;
        }

        const result = renderAbcToCanvas(target, source, state, options);
        if (Array.isArray(result.groups)) {
            groups = result.groups;
        }
        if (result.retry === 'abcjs' && attempt < 12) {
            window.setTimeout(() => render(source, { ...options, attempt: attempt + 1 }), 100);
        }
    };

    const scheduleRender = (source, options = {}) => {
        if (renderTimer !== null) {
            window.clearTimeout(renderTimer);
        }
        renderTimer = window.setTimeout(() => {
            renderTimer = null;
            render(source, options);
        }, 40);
    };

    const highlight = (index) => highlightSheetNote(getSvg(), groups, index);
    const clearHighlight = () => clearSheetHighlight(getSvg(), groups);

    const destroy = () => {
        if (renderTimer !== null) {
            window.clearTimeout(renderTimer);
            renderTimer = null;
        }
    };

    return { render, scheduleRender, reindex, highlight, clearHighlight, destroy };
}
