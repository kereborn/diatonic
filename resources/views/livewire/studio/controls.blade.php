<div class="topology-controls">
    <label class="topology-field">
        Treble Topology
        <select wire:model.live="trebleTopologyKey" class="topology-select">
            @foreach ($trebleTopologies as $key => $item)
                <option value="{{ $key }}">{{ $item['label'] }}</option>
            @endforeach
        </select>
    </label>

    <label class="topology-field">
        Treble Tuning
        <select wire:model.live="trebleTuningKey" class="topology-select">
            @foreach ($trebleTunings as $key => $item)
                <option value="{{ $key }}">{{ $item['label'] }}</option>
            @endforeach
        </select>
    </label>

    <label class="topology-field">
        Bass Topology
        <select wire:model.live="bassTopologyKey" class="topology-select">
            @foreach ($bassTopologies as $key => $item)
                <option value="{{ $key }}">{{ $item['label'] }}</option>
            @endforeach
        </select>
    </label>

    <label class="topology-field">
        Bass Tuning
        <select wire:model.live="bassTuningKey" class="topology-select">
            @foreach ($bassTunings as $key => $item)
                <option value="{{ $key }}">{{ $item['label'] }}</option>
            @endforeach
        </select>
    </label>
</div>
