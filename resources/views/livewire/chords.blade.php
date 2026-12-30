<div
    class="studio-shell studio-shell--chords"
    :data-key-orientation="keyOrientation"
    x-data="studioEngine({
        abc: @js($abc ?? ''),
        events: @js($events ?? []),
        bpm: @js($bpm ?? 120),
        bellowsDirection: @js($bellowsDirection ?? 'pull'),
        buttonRowMap: @js($buttonRowMap ?? []),
        pullButtonRowMap: @js($pullButtonRowMap ?? []),
        savedConfig: @js($savedConfig ?? []),
        mode: @js($mode ?? 'studio'),
    })"
>
    <div class="studio-toolbar-group studio-chord-bar no-print">
        <span class="studio-chord-readout" x-text="'Chord: ' + activeChord"></span>
        @foreach (['C', 'D', 'E', 'F', 'G', 'A', 'B'] as $root)
            <button type="button" class="studio-btn" @click="selectChordRoot('{{ $root }}', '')">{{ $root }}</button>
            <button type="button" class="studio-btn" @click="selectChordRoot('{{ $root }}', '#')">{{ $root }}#</button>
            <button type="button" class="studio-btn" @click="selectChordRoot('{{ $root }}', 'b')">{{ $root }}b</button>
        @endforeach
    </div>

    @include('livewire.studio.workspace')

</div>
