<div
    x-data="{
        showLeft: true,
        showCenter: true,
        showRight: true,
    }"
>
    <div class="studio-triptych-toolbar" role="group" aria-label="Toggle studio sections">
        <button
            type="button"
            class="studio-toggle-btn"
            :aria-pressed="showLeft.toString()"
            @click="showLeft = !showLeft"
            x-text="showLeft ? 'Hide Left' : 'Show Left'"
        ></button>
        <button
            type="button"
            class="studio-toggle-btn"
            :aria-pressed="showCenter.toString()"
            @click="showCenter = !showCenter"
            x-text="showCenter ? 'Hide Mid' : 'Show Mid'"
        ></button>
        <button
            type="button"
            class="studio-toggle-btn"
            :aria-pressed="showRight.toString()"
            @click="showRight = !showRight"
            x-text="showRight ? 'Hide Right' : 'Show Right'"
        ></button>
    </div>

    <div
        class="studio-triptych"
        :data-left-hidden="(!showLeft).toString()"
        :data-right-hidden="(!showRight).toString()"
    >
        <aside class="studio-triptych__left" x-show="showLeft" x-cloak>
            @yield('studio-left')
        </aside>

        <main class="studio-triptych__center" x-show="showCenter" x-cloak>
            <section class="topology-panel topology-panel--interactive">
                <h2 class="topology-panel-title">Treble</h2>
                <x-button-bank
                    wire:key="treble-{{ $trebleTopologyKey }}-{{ $trebleTuningKey }}"
                    :topology="$trebleTopology"
                    :tuning="$trebleTuning"
                    :direction="$bellowsDirection"
                    :rank-semitones="$trebleTuning['semitones'] ?? []"
                />
            </section>
        </main>

        <aside class="studio-triptych__right" x-show="showRight" x-cloak>
            @yield('studio-right')
        </aside>

        <section class="studio-triptych__bass" x-show="showCenter" x-cloak>
            @include('livewire.studio.bass-panel', [
                'bassTopologyKey' => $bassTopologyKey,
                'bassTuningKey' => $bassTuningKey,
                'bassTopology' => $bassTopology,
                'bassTuning' => $bassTuning,
                'bellowsDirection' => $bellowsDirection,
            ])
        </section>
    </div>
</div>
