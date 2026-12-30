<div
    class="studio-shell studio-shell--config"
    x-data="studioEngine({
        abc: @js($abc ?? ''),
        events: @js($events ?? []),
        bpm: @js($bpm ?? 120),
        bellowsDirection: @js($bellowsDirection ?? 'pull'),
        buttonRowMap: @js($buttonRowMap ?? []),
        pullButtonRowMap: @js($pullButtonRowMap ?? []),
        savedConfig: @js($savedConfig ?? []),
        mode: 'config',
    })"
>
    <section class="studio-config-panel" aria-label="Studio configuration">
        <div class="studio-config-row">
            <label class="studio-config-label" for="config-rows">Rows</label>
            <select
                id="config-rows"
                class="studio-select"
                x-model="rowStyle"
                @change="setRowStyle($event.target.value)"
            >
                <option value="primes">7 / 7' / 7" / 7"'</option>
                <option value="superscript">Superscript</option>
                <option value="chevrons">Chevrons</option>
                <option value="bars">Bars</option>
                <option value="dots">Dots</option>
            </select>
        </div>

        <div class="studio-config-row">
            <label class="studio-config-label" for="config-tuning">Tuning</label>
            <select
                id="config-tuning"
                class="studio-select"
                x-model="tuning"
                @change="setTuning($event.target.value)"
            >
                @forelse ($tunings ?? [] as $key => $tuning)
                    @php
                        $value = is_array($tuning) ? ($tuning['id'] ?? $tuning['slug'] ?? $key) : $key;
                        $label = is_array($tuning) ? ($tuning['label'] ?? $tuning['name'] ?? $value) : $tuning;
                    @endphp
                    <option value="{{ $value }}">{{ $label }}</option>
                @empty
                    <option value="gc-mp-koen">G/C# MP (Koen Daamen)</option>
                @endforelse
            </select>

            <div class="studio-segmented" role="group" aria-label="Key orientation">
                <button
                    type="button"
                    class="studio-btn"
                    :class="{ 'is-active': keyOrientation === 'horizontal' }"
                    @click="setKeyOrientation('horizontal')"
                >
                    Horizontal
                </button>
                <button
                    type="button"
                    class="studio-btn"
                    :class="{ 'is-active': keyOrientation === 'vertical' }"
                    @click="setKeyOrientation('vertical')"
                >
                    Vertical
                </button>
            </div>

            <label class="studio-config-label visually-hidden" for="config-theme">Theme</label>
            <select
                id="config-theme"
                class="studio-select"
                x-model="theme"
                @change="setTheme($event.target.value); $wire.saveConfig({ theme })"
            >

            <option value="system">Theme: OS</option>
                <option value="light">Theme: Light</option>
                <option value="dark">Theme: Dark</option>
            </select>
        </div>
    </section>
</div>
