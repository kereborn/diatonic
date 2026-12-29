@php
    $bassRows = (int) ($topologyMeta['bass_rows'] ?? 4);
    $columnLength = match (true) {
        $bassRows <= 2 => 2,
        $bassRows >= 6 => 6,
        default => 4,
    };
    $bassLayout = $topologyMeta['bass_layout'] ?? '2x4';
@endphp

<div
    wire:key="treble-grid-{{ $tuning }}-{{ $topology }}-{{ $labelMode }}-{{ (int) $mirrorBassY }}"
    class="bank-grid--treble {{ $mirrorBassY ? 'is-mirrored-y' : '' }}"
>
    @foreach ($trebleRows as $rank => $keys)
        <div
            wire:key="treble-rank-{{ $topology }}-{{ $rank }}"
            class="bank-rank"
            data-rank="{{ $rank }}"
        >
            @foreach ($keys as $key)
                <x-split-key
                    wire:key="treble-key-{{ $topology }}-{{ $key['id'] }}"
                    :key-data="$key"
                />
            @endforeach
        </div>
    @endforeach
</div>

<div wire:key="bass-bank-{{ $tuning }}-{{ $topology }}-{{ $bassLayout }}-len-{{ $columnLength }}-{{ $labelMode }}-{{ (int) $mirrorBassY }}">
    @switch($columnLength)
        @case(2)
            @include('livewire.partials.bass-grid-2', ['bassKeys' => $bassKeys, 'topologyMeta' => $topologyMeta])
            @break
        @case(6)
            @include('livewire.partials.bass-grid-6', ['bassKeys' => $bassKeys, 'topologyMeta' => $topologyMeta])
            @break
        @default
            @include('livewire.partials.bass-grid-4', ['bassKeys' => $bassKeys, 'topologyMeta' => $topologyMeta])
    @endswitch
</div>
