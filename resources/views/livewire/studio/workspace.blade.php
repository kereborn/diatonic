<div
    class="studio-shell"
    x-data="studioEngine({
        abc: @js($abcSource),
        events: @js($tablatureEvents),
        bpm: @js($bpm),
        bellowsDirection: @js($bellowsDirection),
    })"
    x-init="
        $watch('$wire.abcSource', (val) => sync({ abc: val, events: $wire.tablatureEvents, bpm: $wire.bpm }));
        $watch('$wire.tablatureEvents', (val) => sync({ events: val, bpm: $wire.bpm }));
        $watch('$wire.bpm', (val) => sync({ bpm: val }));
    "
    :class="{
        'is-labels-hidden': !visibility.labels,
        'is-highlights-hidden': !visibility.highlights,
    }"
>
    <header class="studio-topbar no-print">
        <div class="studio-transport">
            <button
                type="button"
                class="studio-btn"
                @click="play()"
                :disabled="isPlaying || events.length === 0"
                :aria-pressed="isPlaying ? 'true' : 'false'"
            >
                Play
            </button>

            <button
                type="button"
                class="studio-btn"
                @click="pause()"
                :disabled="!isPlaying"
                :aria-pressed="isPaused ? 'true' : 'false'"
            >
                Pause
            </button>

            <button
                type="button"
                class="studio-btn"
                @click="stop()"
                :disabled="!isPlaying && !isPaused && activeIndex === -1"
            >
                Stop
            </button>
        </div>

        <label class="studio-field">
            <span>BPM</span>
            <input
                type="number"
                class="studio-input"
                min="30"
                max="300"
                step="1"
                :value="bpm"
                @change="setBpm($event.currentTarget.value)"
            >
        </label>
    </header>

    @include('livewire.studio.controls')
    @include('livewire.studio.menu-bar')

    <div class="studio-triptych no-print">
        <section class="studio-panel" x-show="visibility.treble" x-cloak>
            <div class="studio-panel__title">Treble Bank</div>
            <div class="bank-grid--treble {{ $topology === 'hex' ? 'bank-grid--hex' : '' }}">
                @foreach ($trebleRows as $rank => $keys)
                    <div class="bank-rank">
                        @foreach ($keys as $index => $key)
                            <x-split-key
                                :id="$key['id']"
                                group="treble"
                                :rank="$rank"
                                :index="$index"
                                :top-label="$key['topLabel'] ?? '—'"
                                :bottom-label="$key['bottomLabel'] ?? '—'"
                                :top-value="$key['topValue'] ?? ''"
                                :bottom-value="$key['bottomValue'] ?? ''"
                                :direction="$bellowsDirection"
                                kind="note"
                            />
                        @endforeach
                    </div>
                @endforeach
            </div>
        </section>

        @include('livewire.studio.abc-editor')

        <section class="studio-panel" x-show="visibility.bass" x-cloak>
            <div class="studio-panel__title">Bass Bank</div>
            <div class="bank-grid--bass">
                @foreach ($bassKeys as $index => $key)
                    <x-split-key
                        :id="$key['id']"
                        group="bass"
                        :rank="$key['rank'] ?? 'row1'"
                        :index="$index"
                        :top-label="$key['topLabel'] ?? '—'"
                        :bottom-label="$key['bottomLabel'] ?? '—'"
                        :top-value="$key['topValue'] ?? ''"
                        :bottom-value="$key['bottomValue'] ?? ''"
                        :direction="$bellowsDirection"
                        :kind="$key['kind'] ?? 'note'"
                    />
                @endforeach
            </div>
        </section>
    </div>

    @include('livewire.studio.sheet-tablature')
</div>
