<div class="studio-menu-bar no-print">
    @foreach (['treble' => 'Treble', 'bass' => 'Bass', 'abc' => 'ABC Editor', 'sheet' => 'Sheet + Tab', 'labels' => 'Key Labels', 'highlights' => 'Highlights'] as $toggleKey => $toggleLabel)
        <label class="studio-toggle">
            <input
                type="checkbox"
                :checked="visibility.{{ $toggleKey }}"
                @change="toggleVisibility('{{ $toggleKey }}')"
            >
            <span>{{ $toggleLabel }}</span>
        </label>
    @endforeach

    <div class="studio-toolbar-group studio-tab-prefs" role="group" aria-label="Tablature w: preferences">
        <button
            type="button"
            class="studio-btn studio-btn--toggle"
            :class="{ 'is-active': visibility.tabNoteNames }"
            :aria-pressed="visibility.tabNoteNames ? 'true' : 'false'"
            @click="toggleVisibility('tabNoteNames')"
        >
            w: Notes
        </button>

        <button
            type="button"
            class="studio-btn studio-btn--toggle"
            :class="{ 'is-active': visibility.tabButtonRows }"
            :aria-pressed="visibility.tabButtonRows ? 'true' : 'false'"
            @click="toggleVisibility('tabButtonRows')"
        >
            w: Buttons
        </button>

        <button
            type="button"
            class="studio-btn studio-btn--toggle"
            :class="{ 'is-active': visibility.tabPullButtons }"
            :aria-pressed="visibility.tabPullButtons ? 'true' : 'false'"
            @click="toggleVisibility('tabPullButtons')"
        >
            w: Pull
        </button>

        <button
            type="button"
            class="studio-btn studio-btn--toggle"
            :class="{ 'is-active': visibility.tabMergedPushPull }"
            :aria-pressed="visibility.tabMergedPushPull ? 'true' : 'false'"
            @click="toggleVisibility('tabMergedPushPull')"
        >
            w: Merged
        </button>

        <label class="studio-field">
            <span>Rows</span>
            <select
                class="studio-select"
                x-model="rowStyle"
                @change="setRowStyle($event.currentTarget.value)"
            >
                <option value="superscript">7 / 7² / 7³ / 7⁴</option>
                <option value="primes">7 / 7′ / 7″ / 7‴</option>
            </select>
        </label>
    </div>

    <div class="studio-toolbar-group" style="margin-left: auto;">
        <label class="studio-field">
            <span>Tuning</span>
            <select wire:model.live="tuning" class="studio-select">
                <option value="GC">G/C (10-10)</option>
                <option value="A">A (11)</option>
                <option value="GC#_MP_KoenDaamen">G/C# MP (Koen Daamen)</option>
                <option value="GCF_12_11_10">G/C/F (12-11-10)</option>
                <option value="GC#_11_10_2">G/C# (11-10-2)</option>
                <option value="GC#_MP_MilleretPignol">G/C# MP (Milleret Pignol)</option>
                <option value="DGCF_11_12_11_10">D/G/C/F (11-12-11-10)</option>
                <option value="ADGC_11_12_11_10">A/D/G/C (11-12-11-10)</option>
                <option value="GC_11_10">G/C (11-10)</option>
                <option value="DG_11_10">D/G (11-10)</option>
            </select>
        </label>

        <button
            type="button"
            class="studio-btn"
            :aria-pressed="keyOrientation === 'horizontal'"
            :class="{ 'studio-btn--active': keyOrientation === 'horizontal' }"
            @click="setKeyOrientation('horizontal')"
        >Horizontal</button>
        <button
            type="button"
            class="studio-btn"
            :aria-pressed="keyOrientation === 'vertical'"
            :class="{ 'studio-btn--active': keyOrientation === 'vertical' }"
            @click="setKeyOrientation('vertical')"
        >Vertical</button>
        <select
            class="studio-select"
            x-model="theme"
            @change="setTheme($event.currentTarget.value)"
        >
            <option value="system">Theme: OS</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
        </select>
    </div>
</div>
