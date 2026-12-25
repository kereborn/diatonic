<section class="studio-panel abc-editor-panel no-print" x-show="visibility.abc" x-cloak>
    <div class="studio-panel__title">ABC Editor</div>

    <div class="abc-editor__toolbar">
        <label class="studio-field">
            <span>Voice</span>
            <select wire:model.live="voiceMode" class="studio-select">
                <option value="both">Both</option>
                <option value="treble">Treble</option>
                <option value="bass">Bass</option>
            </select>
        </label>

        <button type="button" class="studio-btn" wire:click="newAbc">New ABC</button>

        <label class="studio-btn">
            <span>Import ABC</span>
            <input
                type="file"
                accept=".abc,.txt"
                class="hidden"
                @change="
                    const file = $event.target.files?.[0];
                    if (!file) return;
                    file.text().then((text) => {
                        $wire.set('abcSource', text);
                        $event.target.value = '';
                    });
                "
            >
        </label>

        <button type="button" class="studio-btn" @click="exportMidi()">Export MIDI</button>
        <button type="button" class="studio-btn" @click="printSheet()">Print Sheet + Tab</button>
    </div>

    <textarea
        class="abc-editor__textarea"
        wire:model.live.debounce.300ms="abcSource"
        spellcheck="false"
        placeholder="X:1&#10;T:Tune&#10;M:4/4&#10;L:1/4&#10;K:C&#10;C D E F|"
    ></textarea>

    @error('abcSource')
    <p class="abc-editor__error">{{ $message }}</p>
    @enderror
</section>
