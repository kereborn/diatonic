<div class="studio-topbar">
    @include('livewire.studio.menu-bar')

    <div class="studio-topbar-actions">
        <div class="studio-transport" role="group" aria-label="Playback transport">
            <button
                type="button"
                class="menu-toggle studio-transport-btn"
                @click="play()"
                :aria-pressed="isPlaying"
                :disabled="isPlaying"
            >
                Play
            </button>
            <button
                type="button"
                class="menu-toggle studio-transport-btn"
                @click="pause()"
                :aria-pressed="isPaused"
                :disabled="!isPlaying"
            >
                Pause
            </button>
            <button
                type="button"
                class="menu-toggle studio-transport-btn"
                @click="stop()"
                :disabled="!isPlaying && !isPaused"
            >
                Stop
            </button>
        </div>

        <label class="studio-tempo">
            <span>BPM</span>
            <input
                type="number"
                min="30"
                max="300"
                step="1"
                x-model.number="bpm"
                @input="setBpm?.(bpm)"
                @change="setBpm?.(bpm)"
            >
        </label>
    </div>
</div>
