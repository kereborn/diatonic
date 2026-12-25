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

    <label class="studio-field" style="margin-left: auto;">
        <span>Theme</span>
        <select
            class="studio-select"
            x-model="theme"
            @change="setTheme($event.currentTarget.value)"
        >
            <option value="system">Follow OS</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
        </select>
    </label>
</div>
