const LIVEWIRE_DOM_EVENTS = ['livewire:morph', 'livewire:morphed'];

export function emitStudioEvent(name, detail = {}) {
    window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function bindLivewireSync(handler) {
    window.addEventListener('livewire:navigated', handler);
    for (const evt of LIVEWIRE_DOM_EVENTS) {
        document.addEventListener(evt, handler);
    }

    return () => {
        window.removeEventListener('livewire:navigated', handler);
        for (const evt of LIVEWIRE_DOM_EVENTS) {
            document.removeEventListener(evt, handler);
        }
    };
}

export function clampBpm(rawValue, fallback = 120) {
    const parsed = Math.round(Number(rawValue));
    if (!Number.isFinite(parsed)) {
        return fallback;
    }
    return Math.max(30, Math.min(300, parsed));
}

export function applyTheme(mode) {
    const valid = mode === 'light' || mode === 'dark' || mode === 'system' ? mode : 'system';
    document.documentElement.setAttribute('data-theme', valid);
    localStorage.setItem('studio-theme', valid);
    return valid;
}
