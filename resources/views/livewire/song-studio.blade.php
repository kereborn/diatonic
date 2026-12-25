<div
    class="topology-editor"
    x-data="studioEngine({
        abc: @js($abcSource),
        events: @js($tablatureEvents),
        bpm: @js($bpm),
    })"
    x-effect="sync({
        abc: @js($abcSource),
        events: @js($tablatureEvents),
        bpm: @js($bpm),
    })"
>
    <div class="studio-topbar">
        @include('livewire.studio.menu-bar')

        <div class="studio-topbar-actions">
            <div class="studio-transport" role="group" aria-label="Playback transport">
                <button
                    type="button"
                    class="studio-transport-btn"
                    aria-label="Play"
                    title="Play"
                    @click="play()"
                    :aria-pressed="Boolean(isPlaying)"
                    :disabled="Boolean(isPlaying)"
                >
                    <svg class="studio-transport-icon" viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M4 2.75a.75.75 0 0 1 1.14-.64l8 5.25a.75.75 0 0 1 0 1.28l-8 5.25A.75.75 0 0 1 4 13.25v-10.5Z" fill="currentColor" />
                    </svg>
                    <span class="studio-transport-label">Play</span>
                </button>

                <button
                    type="button"
                    class="studio-transport-btn"
                    aria-label="Pause"
                    title="Pause"
                    @click="pause()"
                    :aria-pressed="Boolean(isPaused)"
                    :disabled="!isPlaying"
                >
                    <svg class="studio-transport-icon" viewBox="0 0 16 16" aria-hidden="true">
                        <rect x="3.25" y="2.5" width="3.25" height="11" rx="0.75" fill="currentColor" />
                        <rect x="9.5" y="2.5" width="3.25" height="11" rx="0.75" fill="currentColor" />
                    </svg>
                    <span class="studio-transport-label">Pause</span>
                </button>

                <button
                    type="button"
                    class="studio-transport-btn"
                    aria-label="Stop"
                    title="Stop"
                    @click="stop()"
                    :disabled="!isPlaying && !isPaused"
                >
                    <svg class="studio-transport-icon" viewBox="0 0 16 16" aria-hidden="true">
                        <rect x="3" y="3" width="10" height="10" rx="1" fill="currentColor" />
                    </svg>
                    <span class="studio-transport-label">Stop</span>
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
                    @input="setBpm(bpm)"
                    @change="setBpm(bpm)"
                >
            </label>
        </div>
    </div>

    @include('livewire.studio.controls')

    <div
        class="studio-triptych"
        x-data="{
            visibility: {
                treble: true,
                bass: true,
                abc: true,
                sheet: true,
                labels: true,
                highlights: true,
            },
        }"
        x-on:studio-visibility.window="if ($event.detail?.visibility) visibility = { ...visibility, ...$event.detail.visibility }"
        :class="{
            'is-labels-hidden': !visibility.labels,
            'is-highlights-hidden': !visibility.highlights,
        }"
    >
        <div class="studio-triptych__left" x-show="visibility.bass" x-cloak>
            @include('livewire.studio.bass-panel')
        </div>

        <div class="studio-triptych__center" x-show="visibility.abc || visibility.sheet" x-cloak>
            <div x-show="visibility.abc" x-cloak>
                @include('livewire.studio.abc-editor')
            </div>

            <div x-show="visibility.sheet" x-cloak>
                @include('livewire.studio.sheet-tablature')
            </div>
        </div>

        <div class="studio-triptych__right" x-show="visibility.treble" x-cloak>
            @include('livewire.studio.treble-panel')
        </div>
    </div>
</div>
