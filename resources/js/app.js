import abcjs from 'abcjs';
import { attachGlobalPlayer } from './studio/audio.js';
import { studioEngine } from './studio/engine.js';

window.ABCJS = abcjs;
attachGlobalPlayer();

function registerStudioEngine() {
    if (window.Alpine && typeof window.Alpine.data === 'function') {
        window.Alpine.data('studioEngine', studioEngine);
    }
}

document.addEventListener('livewire:init', registerStudioEngine, { once: true });
document.addEventListener('alpine:init', registerStudioEngine, { once: true });
registerStudioEngine();
