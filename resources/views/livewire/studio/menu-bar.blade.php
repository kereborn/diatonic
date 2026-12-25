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
</div>
