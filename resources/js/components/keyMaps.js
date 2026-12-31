const isChordLabel = (raw) => {
    const v = String(raw ?? '').trim().toUpperCase();
    if (!v) return false;
    if (/[_-](MAJ|MIN|M|DIM|AUG|7|SUS|ADD)/i.test(v)) return true;
    return /^[A-G][#B♯♭]?(?:M|MAJ|MIN|DIM|AUG|SUS)?\d*(?:\/[A-G][#B♯♭]?)?$/.test(v)
        && !/[A-G][#B♯♭]?-?\d+$/.test(v);
};

const rankNum = (el) => Number(String(el.dataset.rank || '').match(/\d+/)?.[0] ?? 99);

export function buildLiveButtonRowMaps(buttonRowMap = {}, pullButtonRowMap = {}, doc = document) {
    const pushPrimary = {};
    const pullPrimary = {};
    const pushFallback = {};
    const pullFallback = {};

    for (const btn of doc.querySelectorAll('.split-key[data-group="treble"][data-key]')) {
        const row = rankNum(btn);
        const index = Number(btn.dataset.index);
        if (row <= 0 || row === 99 || !Number.isFinite(index)) continue;

        const code = `${index + 1}R${row}`;
        const top = String(btn.dataset.top || '').trim().toUpperCase();
        const bottom = String(btn.dataset.bottom || '').trim().toUpperCase();
        const primary = row <= 2;

        if (top) (primary ? pushPrimary : pushFallback)[top] ??= code;
        if (bottom) (primary ? pullPrimary : pullFallback)[bottom] ??= code;
    }

    return {
        push: { ...pushFallback, ...buttonRowMap, ...pushPrimary },
        pull: { ...pullFallback, ...pullButtonRowMap, ...pullPrimary },
    };
}

export function buildBassMaps(doc = document) {
    const avail = {};
    const buttons = Array.from(doc.querySelectorAll('.split-key[data-group="bass"][data-key]'));
    const ordered = [...buttons.filter((b) => rankNum(b) <= 2), ...buttons.filter((b) => rankNum(b) > 2)];

    for (const btn of ordered) {
        if (btn.dataset.empty === 'true') continue;
        const halves = btn.querySelectorAll('.split-key__half');
        const isChordKind = btn.dataset.kind === 'chord';

        for (const [raw, side, chordFlag] of [
            [btn.dataset.top || halves[0]?.textContent, 'push', 'pushChord'],
            [btn.dataset.bottom || halves[1]?.textContent, 'pull', 'pullChord'],
        ]) {
            const label = String(raw || '').trim().toUpperCase();
            if (!label || !isChordLabel(label)) continue;
            const hasChord = isChordKind || /7|M|DIM|AUG|SUS/.test(label);
            const keys = [label];
            const root = label.match(/^([A-G][#B]?)/)?.[1];
            if (root && root !== label) keys.push(root);

            for (const k of keys) {
                avail[k] ??= { push: false, pull: false, pushChord: false, pullChord: false };
                avail[k][side] = true;
                if (hasChord) avail[k][chordFlag] = true;
            }
        }
    }

    const dir = { A: 'pull', D: 'pull', E: 'push', E7: 'push' };
    for (const [key, f] of Object.entries(avail)) {
        if (key in dir) continue;
        if (f.push && f.pull) dir[key] = f.pushChord && !f.pullChord ? 'push' : 'pull';
        else if (f.push) dir[key] = 'push';
        else if (f.pull) dir[key] = 'pull';
    }

    return { avail, dir };
}
