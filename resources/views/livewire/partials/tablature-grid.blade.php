<div
    class="bank-grid--bass"
    data-bass-layout="{{ $topologyMeta['bass_layout'] ?? '3x6' }}"
    style="--bass-cols: {{ $topologyMeta['bass_cols'] ?? 3 }}; --bass-rows: {{ $topologyMeta['bass_rows'] ?? 6 }};"
>
    @php
        $cols = max(1, (int) ($topologyMeta['bass_cols'] ?? 3));
    @endphp

    @foreach ($bassKeys as $i => $key)
        @php
            $rowParity = intdiv($i, $cols) % 2 === 1 ? 'odd' : 'even';
        @endphp
        <x-split-key :key-data="$key" data-row-parity="{{ $rowParity }}" />
    @endforeach
</div>
