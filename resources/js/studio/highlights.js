export function resolveButtonKey(note, root = document) {
    if (!note || typeof note !== 'object') return null;

    if (typeof note.keyId === 'string' && note.keyId.length > 0) {
        return note.keyId;
    }

    const voice = String(note.voice ?? 'treble').toLowerCase() === 'bass' ? 'bass' : 'treble';
    const rank = typeof note.rank === 'string' ? note.rank : null;
    const button = Number.isInteger(note.button) ? note.button : null;

    if (rank && button !== null && button >= 0) {
        return `${voice}-${rank}-${button}`;
    }

    // Fallback: match by rendered button text inside the active voice bank
    const label = note.note ?? note.chord ?? note.label ?? null;
    if (!label || label === '—') return null;

    const dir = note.direction === 'pull' ? 'pull' : 'push';
    const selector = voice === 'bass'
        ? `.button-bank--bass [data-key] .button-half--${dir}`
        : `.button-bank:not(.button-bank--bass) [data-key] .button-half--${dir}`;

    for (const btn of root.querySelectorAll(selector)) {
        if (btn.textContent?.trim() === String(label).trim()) {
            return btn.closest('[data-key]')?.getAttribute('data-key') ?? null;
        }
    }

    return null;
}

export function applyDomHighlights(highlights = {}, root = document) {
    root.querySelectorAll('[data-key]').forEach((el) => {
        const key = el.getAttribute('data-key');
        const dir = key ? highlights[key] : null;
        el.classList.toggle('is-push', dir === 'push');
        el.classList.toggle('is-pull', dir === 'pull');
    });
}

export function broadcastHighlights(highlights = {}) {
    window.dispatchEvent(new CustomEvent('studio-highlights', {
        detail: { highlights: { ...highlights } },
    }));
}
