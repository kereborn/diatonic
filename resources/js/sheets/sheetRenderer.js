export function indexSheetNotes(svg, visualObj) {
    if (!svg) {
        return [];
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

    const lines = visualObj?.lines;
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

    return groups;
}

export function clearSheetHighlight(svg, groups = []) {
    if (svg) {
        for (const el of svg.querySelectorAll('.is-playing-note')) {
            el.classList.remove('is-playing-note');
        }
    }
    for (const el of groups) {
        el.classList.remove('is-playing-note');
    }
}

export function highlightSheetNote(svg, groups, index) {
    clearSheetHighlight(svg, groups);

    const group = groups[index];
    if (!group) {
        return;
    }

    group.classList.add('is-playing-note');
    for (const node of group.querySelectorAll('path, ellipse, circle, use, rect, polygon')) {
        node.classList.add('is-playing-note');
    }
}

export function renderAbcToCanvas(target, source, visualObjRef, options = {}) {
    const force = Boolean(options?.force);
    const renderAbc = window.ABCJS?.renderAbc ?? window.abcjs?.renderAbc;
    if (typeof renderAbc !== 'function') {
        return { rendered: false, retry: 'abcjs', visualObj: visualObjRef.current, groups: [] };
    }

    const normalized = String(source ?? '').trim();
    const hasSvg = Boolean(target.querySelector('svg'));
    if (!force && hasSvg && normalized === visualObjRef.lastAbc) {
        return { rendered: false, retry: null, visualObj: visualObjRef.current, groups: null };
    }

    visualObjRef.lastAbc = normalized;
    const abcText = normalized || 'X:1\nT:Untitled\nM:4/4\nL:1/4\nK:C\nC D E F|';

    try {
        target.innerHTML = '';
        const visualObjs = renderAbc(target, abcText, {
            responsive: 'resize',
            add_classes: true,
        });
        const visualObj = Array.isArray(visualObjs) ? visualObjs[0] ?? null : null;
        visualObjRef.current = visualObj;
        const svg = target.querySelector('svg');
        const groups = indexSheetNotes(svg, visualObj);
        return { rendered: true, retry: null, visualObj, groups };
    } catch (err) {
        console.warn('[studioEngine] abcjs render failed', err);
        return { rendered: false, retry: null, visualObj: visualObjRef.current, groups: [] };
    }
}
