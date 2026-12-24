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
