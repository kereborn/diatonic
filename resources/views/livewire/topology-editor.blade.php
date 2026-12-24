<div class="topology-editor">
    <div class="topology-controls">
        <label class="topology-field">
            Treble Topology
            <select wire:model.live="trebleTopologyKey" class="topology-select">
                @foreach ($trebleTopologies as $key => $preset)
                    <option value="{{ $key }}">{{ $preset['label'] ?? $key }}</option>
                @endforeach
            </select>
        </label>

        <label class="topology-field">
            Treble Tuning
            <select wire:model.live="trebleTuningKey" class="topology-select">
                @foreach ($trebleTunings as $key => $preset)
                    <option value="{{ $key }}">{{ $preset['label'] ?? $key }}</option>
                @endforeach
            </select>
        </label>

        <label class="topology-field">
            Bass Topology
            <select wire:model.live="bassTopologyKey" class="topology-select">
                @foreach ($bassTopologies as $key => $preset)
                    <option value="{{ $key }}">{{ $preset['label'] ?? $key }}</option>
                @endforeach
            </select>
        </label>

        <label class="topology-field">
            Bass Tuning
            <select wire:model.live="bassTuningKey" class="topology-select">
                @foreach ($bassTunings as $key => $preset)
                    <option value="{{ $key }}">{{ $preset['label'] ?? $key }}</option>
                @endforeach
            </select>
        </label>

        <label class="topology-field">
            Bellows
            <select wire:model.live="bellowsDirection" class="topology-select">
                <option value="push">Push (Close)</option>
                <option value="pull">Pull (Open)</option>
            </select>
        </label>
    </div>

    <section
        wire:key="treble-bank-{{ $trebleTopologyKey }}-{{ $trebleTuningKey }}-{{ $bellowsDirection }}"
        class="topology-panel topology-panel--interactive"
        x-data="buttonBankClient({
            direction: @js($bellowsDirection),
            rankSemitones: @js($trebleTuning['semitones'] ?? []),
        })"
    >
        <h2 class="topology-panel-title">Treble</h2>
        <x-button-bank
            wire:key="treble-{{ $trebleTopologyKey }}-{{ $trebleTuningKey }}"
            :topology="$trebleTopology"
            :tuning="$trebleTuning"
            :direction="$bellowsDirection"
            :rank-semitones="$trebleTuning['semitones'] ?? []"
        />
    </section>

    @include('livewire.studio.bass-panel', [
        'bassTopologyKey' => $bassTopologyKey,
        'bassTuningKey' => $bassTuningKey,
        'bassTopology' => $bassTopology,
        'bassTuning' => $bassTuning,
        'bellowsDirection' => $bellowsDirection,
    ])
</div>
