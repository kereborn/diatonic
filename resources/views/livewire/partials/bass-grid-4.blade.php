@php
    $length = 4;
    $cols = max(1, (int) ($topologyMeta['bass_cols'] ?? 2));
    $keys = array_slice($bassKeys ?? [], 0, $cols * $length);
    $columns = array_chunk($keys, $length);
    $bassLayout = $topologyMeta['bass_layout'] ?? "{$cols}x{$length}";
    $bassShape = $topologyMeta['bass_shape'] ?? 'square';
@endphp

<div
    class="bank-grid--bass bank-grid--bass-len-{{ $length }}"
    data-bass-layout="{{ $bassLayout }}"
    data-bass-shape="{{ $bassShape }}"
    data-bass-rows="{{ $length }}"
    data-bass-cols="{{ $cols }}"
>
    @foreach ($columns as $colIndex => $columnKeys)
        <div class="bass-col" data-col="{{ $colIndex }}">
            @foreach ($columnKeys as $rowIndex => $key)
                <x-split-key
                    wire:key="bass-{{ $bassLayout }}-{{ $colIndex }}-{{ $rowIndex }}-{{ $key['id'] ?? 'slot' }}"
                    :key-data="$key"
                />
            @endforeach
        </div>
    @endforeach
</div>
