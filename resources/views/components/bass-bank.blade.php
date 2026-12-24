@props([
    'topology' => [],
    'tuning' => [],
    'direction' => 'push',
    'rankSemitones' => [],
    'bassLayout' => 'bass/chord',
    'bassRows' => 2,
    'bassCols' => 4,
])

@php
    $activeDirection = in_array($direction, ['push', 'pull'], true) ? $direction : 'push';
    $effectiveLayout = $bassLayout === 'hex' ? 'hex' : 'bass/chord';
    $rows = is_numeric($bassRows) && (int) $bassRows > 0 ? (int) $bassRows : 2;
    $cols = is_numeric($bassCols) && (int) $bassCols > 0 ? (int) $bassCols : 4;

    $normalizeRowKey = static function (string $key, int $fallbackIndex): string {
        $trimmed = trim($key);
        if (preg_match('/^row(\d+)$/i', $trimmed, $m) === 1) {
            return 'row' . (int) $m[1];
        }

        return $trimmed !== '' ? $trimmed : 'row' . ($fallbackIndex + 1);
    };

    $extractRowRanks = static function (mixed $source) use (&$extractRowRanks, $normalizeRowKey): array {
        if (! is_array($source) || $source === []) {
            return [];
        }

        foreach (['ranks', 'rows', 'layout', 'keyboard', 'bass', 'tuning'] as $wrapper) {
            if (is_array($source[$wrapper] ?? null) && $source[$wrapper] !== []) {
                return $extractRowRanks($source[$wrapper]);
            }
        }

        if (isset($source['push']) && is_array($source['push']) && ! array_is_list($source['push'])) {
            $out = [];
            $rowKeys = array_unique([
                ...array_keys($source['push']),
                ...(is_array($source['pull'] ?? null) ? array_keys($source['pull']) : []),
            ]);
            $idx = 0;
            foreach ($rowKeys as $rk) {
                $rowKey = $normalizeRowKey((string) $rk, $idx);
                $out[$rowKey] = [
                    'push' => is_array($source['push'][$rk] ?? null) ? array_values($source['push'][$rk]) : [],
                    'pull' => is_array($source['pull'][$rk] ?? null) ? array_values($source['pull'][$rk]) : [],
                ];
                $idx++;
            }

            return $out;
        }

        $out = [];
        $pos = 0;
        foreach ($source as $key => $value) {
            if (! is_array($value)) {
                continue;
            }

            $rowKey = is_int($key) ? 'row' . ($pos + 1) : $normalizeRowKey((string) $key, $pos);
            $out[$rowKey] = $value;
            $pos++;
        }

        return $out;
    };

    $rawTopologyRanks = $extractRowRanks($topology);
    $rawTuningRanks = $extractRowRanks($tuning);
    $rankKeys = array_values(array_unique([
        ...array_keys($rawTopologyRanks),
        ...array_keys($rawTuningRanks),
    ]));

    $flatPush = [];
    $flatPull = [];
    foreach ($rankKeys as $rk) {
        $spec = is_array($rawTopologyRanks[$rk] ?? null) ? $rawTopologyRanks[$rk] : [];
        $tun = is_array($rawTuningRanks[$rk] ?? null) ? $rawTuningRanks[$rk] : [];
        $pushArr = is_array($tun['push'] ?? null) ? array_values($tun['push']) : [];
        $pullArr = is_array($tun['pull'] ?? null) ? array_values($tun['pull']) : [];
        $rowCount = max(isset($spec['count']) ? (int) $spec['count'] : 0, count($pushArr), count($pullArr));

        for ($i = 0; $i < $rowCount; $i++) {
            $flatPush[] = $pushArr[$i] ?? '—';
            $flatPull[] = $pullArr[$i] ?? '—';
        }
    }

    $semitoneList = is_array($rankSemitones) ? array_values($rankSemitones) : [];
@endphp

<div
    class="button-bank button-bank--bass {{ $effectiveLayout === 'hex' ? 'button-bank--bass-hex' : 'button-bank--bass-chord' }}"
    data-direction="{{ $activeDirection }}"
    data-voice="bass"
    data-bass-layout="{{ $effectiveLayout }}"
    data-bass-rows="{{ $rows }}"
    data-bass-cols="{{ $cols }}"
    style="--bass-rows: {{ $rows }}; --bass-cols: {{ $cols }};"
>
    @for ($r = 0; $r < $rows; $r++)
        @php
            $rankKey = 'row' . ($r + 1);
            $offset = $r * $cols;
            $pushSlice = array_slice($flatPush, $offset, $cols);
            $pullSlice = array_slice($flatPull, $offset, $cols);
            $stagger = ($effectiveLayout === 'hex' && $r % 2 === 1) ? 1 : 0;
            $shift = (int) ($semitoneList[$r] ?? 0);
        @endphp

        <div
            class="button-row {{ $effectiveLayout === 'hex' ? 'button-row--hex' : 'button-row--bass-chord' }}"
            data-rank="{{ $rankKey }}"
            data-row-index="{{ $r }}"
            data-source-rank-index="{{ $r }}"
            style="--rank-index: {{ $r }}; --source-rank-index: {{ $r }}; --rank-stagger: {{ $stagger }}; --row-cols: {{ $cols }}; grid-row: {{ $r + 1 }}; grid-column: 1 / -1;"
        >
            @for ($c = 0; $c < $cols; $c++)
                @php
                    $flatIndex = $offset + $c;
                    $keyId = "bass-{$rankKey}-{$c}";
                    $pushLabel = $pushSlice[$c] ?? '—';
                    $pullLabel = $pullSlice[$c] ?? '—';
                    $activeLabel = $activeDirection === 'pull' ? $pullLabel : $pushLabel;
                @endphp
                <button
                    type="button"
                    class="accordion-button accordion-button--split-y {{ $effectiveLayout === 'hex' ? 'accordion-button--hex' : 'accordion-button--bass-chord' }}"
                    @if ($effectiveLayout === 'bass/chord')
                        style="grid-row: {{ $r + 1 }}; grid-column: {{ $c + 1 }};"
                    @endif
                    data-key="{{ $keyId }}"
                    data-voice="bass"
                    data-kind="note"
                    data-rank="{{ $rankKey }}"
                    data-index="{{ $c }}"
                    data-source-index="{{ $flatIndex }}"
                    data-shift="{{ $shift }}"
                    data-push="{{ $pushLabel }}"
                    data-pull="{{ $pullLabel }}"
                >
                    <span
                        class="button-half button-half--push {{ $activeDirection === 'push' ? 'is-active' : '' }}"
                        @pointerdown.stop.prevent="press('{{ $keyId }}', '{{ $pushLabel }}', {{ $r }}, { direction: 'push', voice: 'bass', kind: 'note' })"
                        @pointerup.stop="release()"
                        @pointercancel.stop="release()"
                    >
                        {{ $pushLabel }}
                    </span>
                    <span
                        class="button-half button-half--pull {{ $activeDirection === 'pull' ? 'is-active' : '' }}"
                        @pointerdown.stop.prevent="press('{{ $keyId }}', '{{ $pullLabel }}', {{ $r }}, { direction: 'pull', voice: 'bass', kind: 'note' })"
                        @pointerup.stop="release()"
                        @pointercancel.stop="release()"
                    >
                        {{ $pullLabel }}
                    </span>
                    <span class="sr-only">{{ $activeLabel }}</span>
                </button>
            @endfor
        </div>
    @endfor
</div>
