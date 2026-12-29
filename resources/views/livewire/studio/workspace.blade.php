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
        <div class="studio-transport" role="group" aria-label="Transport controls">
            <button
                type="button"
                class="studio-btn studio-btn--icon"
                aria-label="Play"
                title="Play"
                @click="play()"
                :disabled="isPlaying || events.length === 0"
                :aria-pressed="isPlaying ? 'true' : 'false'"
            >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                    <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
                </svg>
            </button>

            <button
                type="button"
                class="studio-btn studio-btn--icon"
                aria-label="Pause"
                title="Pause"
                @click="pause()"
                :disabled="!isPlaying"
                :aria-pressed="isPaused ? 'true' : 'false'"
            >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
            </button>

            <button
                type="button"
                class="studio-btn studio-btn--icon"
                aria-label="Stop"
                title="Stop"
                @click="stop()"
                :disabled="!isPlaying && !isPaused && activeIndex === -1"
            >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                    <rect x="6" y="6" width="12" height="12" rx="1.5" />
                </svg>
            </button>
        </div>


        <div class="bpm-control" role="group" aria-label="Tempo BPM">
            <button
                type="button"
                class="studio-btn studio-btn--icon"
                aria-label="Decrease BPM by 1"
                title="Decrease BPM (-1)"
                @click="setBpm(Number(bpm) - 1)"
                :disabled="Number(bpm) <= 30"
            >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                    <path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
                </svg>
            </button>

            <label class="bpm-slider" aria-label="BPM">
                <input
                    type="range"
                    class="bpm-slider__input"
                    min="30"
                    max="300"
                    step="1"
                    :value="bpm"
                    @input="setBpm($event.currentTarget.value)"
                    @change="setBpm($event.currentTarget.value)"
                >
                <span class="bpm-slider__readout" x-text="`${bpm} BPM`"></span>
            </label>

            <button
                type="button"
                class="studio-btn studio-btn--icon"
                aria-label="Increase BPM by 1"
                title="Increase BPM (+1)"
                @click="setBpm(Number(bpm) + 1)"
                :disabled="Number(bpm) >= 300"
            >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                    <path d="m10 6-1.41 1.41L13.17 12l-4.58 4.59L10 18l6-6z" />
                </svg>
            </button>
        </div>

    </header>
    @include('livewire.studio.menu-bar')

    <div class="studio-triptych min-content no-print">
        <section class="studio-panel bass" x-show="visibility.bass" x-cloak>
            <div class="studio-panel__title">Bass Bank</div>
            <div class="bank-scroll squeezebox-bellows">
                <div
                    class="bank-grid--bass"
                    style="--bass-cols: {{ $topologyMeta['bass_cols'] ?? 4 }};"
                >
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
                            :wire:key="'treble-' . $tuning . '-' . $bellowsDirection . '-' . ($key['id'] ?? $rank . '-' . $index)"
                        />
                    @endforeach
                </div>
            </div>
        </section>

        <div class="studio-mid-section">
            @include('livewire.studio.abc-editor')
            @include('livewire.studio.sheet-tablature')
        </div>

        <section class="studio-panel treble" x-show="visibility.treble" x-cloak>
            <div class="studio-panel__title">Treble Bank ({{ $topology }})</div>
            <div class="bank-scroll squeezebox-bellows">
                <div class="bank-grid--treble {{ !empty($topologyMeta['hex']) ? 'bank-grid--hex' : '' }}">
                    @foreach ($trebleRows as $rank => $keys)
                        @php
                            $stagger = $topologyMeta['stagger'][$rank] ?? 0;
                        @endphp
                        <div
                            class="bank-rank"
                            data-rank="{{ $rank }}"
                            style="--rank-stagger-units: {{ $stagger }};"
                        >
                            @foreach ($keys as $index => $key)
                                <x-split-key
                                    :id="$key['id'] ?? 'treble-' . $rank . '-' . $index"
                                    group="treble"
                                    :rank="$rank"
                                    :index="$index"
                                    :top-label="$key['topLabel'] ?? '—'"
                                    :bottom-label="$key['bottomLabel'] ?? '—'"
                                    :top-value="$key['topValue'] ?? ''"
                                    :bottom-value="$key['bottomValue'] ?? ''"
                                    :direction="$bellowsDirection"
                                    kind="note"
                                    :wire:key="'bass-' . $tuning . '-' . $bellowsDirection . '-' . $key['id']"
                                />

                            @endforeach
                        </div>
                    @endforeach
                </div>
            </div>
        </section>
    </div>
</div>
