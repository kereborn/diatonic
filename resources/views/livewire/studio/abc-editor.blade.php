<section class="topology-panel abc-editor-panel">
    <div class="studio-toolbar">
        <h2 class="topology-panel-title">ABC Source</h2>
        <div class="studio-actions">
            <label class="topology-field studio-inline-field">
                Voice
                <select wire:model.live="voiceMode" class="topology-select">
                    <option value="both">Both</option>
                    <option value="treble">Treble only</option>
                    <option value="bass">Bass only</option>
                </select>
            </label>
            <button type="button" wire:click="newAbc" class="studio-btn">New ABC</button>
            <label class="studio-btn">
                Import ABC
                <input type="file" accept=".abc,.txt" class="sr-only" @change="importFile($event)" />
            </label>
            <button type="button" @click="exportMidi()" class="studio-btn">Export MIDI</button>
            <button type="button" @click="printSheet()" class="studio-btn">Print Sheet + Tab</button>
        </div>
    </div>

    <textarea
        wire:model.live.debounce.300ms="abcSource"
        rows="6"
        class="topology-select studio-json"
        spellcheck="false"
    ></textarea>

    @error('abcSource')
    <p class="studio-error">{{ $message }}</p>
    @enderror
</section>
