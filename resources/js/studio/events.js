export function clampBpm(value, min = 30, max = 260) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) return 120;
    return Math.max(min, Math.min(max, parsed));
}

export function emitStudioEvent(name, detail = {}) {
    window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function applyTheme(theme) {
    const root = document.documentElement;
    if (theme === 'light' || theme === 'dark') {
        root.setAttribute('data-theme', theme);
    } else {
        root.removeAttribute('data-theme');
    }
}

export function bindLivewireSync(onSync) {
    const handler = () => {
        if (typeof onSync === 'function') {
            onSync();
        }
    };

    document.addEventListener('livewire:navigated', handler);
    window.addEventListener('studio-engine-sync', handler);

    return () => {
        document.removeEventListener('livewire:navigated', handler);
        window.removeEventListener('studio-engine-sync', handler);
    };
}

export function bindAbcChangeListener(getEditorEl) {
    const onAbcChange = (event) => {
        const nextAbc = event?.detail?.abc;
        if (typeof nextAbc !== 'string') return;

        const editorEl = typeof getEditorEl === 'function' ? getEditorEl() : null;
        if (!editorEl) return;
        if (!event?.detail?.force && document.activeElement === editorEl) return;

        if (editorEl.value !== nextAbc) {
            editorEl.value = nextAbc;
            editorEl.dispatchEvent(new Event('input', { bubbles: true }));
            editorEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
    };

    window.addEventListener('studio-abc-change', onAbcChange);
    return () => window.removeEventListener('studio-abc-change', onAbcChange);
}
