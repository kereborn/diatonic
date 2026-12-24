<div
    class="treble-vertical-wrap"
    wire:key="treble-{{ $trebleTopologyKey }}-{{ $trebleTuningKey }}"
>
    <h2 class="topology-panel-title">Treble</h2>

    <x-treble-bank
        :topology="$trebleTopology ?? []"
        :tuning="$trebleTuning ?? []"
        :direction="$direction ?? 'push'"
        :rank-semitones="$rankSemitones ?? []"
        :flip-y="$flipY ?? true"
        :flip-x="$flipX ?? true"
        :stagger-scale="$staggerScale ?? -1"
    />
</div>
