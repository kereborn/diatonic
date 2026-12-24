@props([
    'topology' => [],
    'tuning' => [],
    'direction' => 'push',
    'rankSemitones' => [],
    'flipY' => true,
    'flipX' => true,
    'staggerScale' => -1,
])

@php
    $activeDirection = in_array($direction, ['push', 'pull'], true) ? $direction : 'push';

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

        foreach (['ranks', 'rows', 'layout', 'keyboard', 'treble', 'tuning'] as $wrapper) {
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

    $canonicalRankKeys = array_values(array_unique([
        ...array_keys($rawTopologyRanks),
        ...array_keys($rawTuningRanks),
    ]));

    $rankKeys = $flipY ? array_reverse($canonicalRankKeys) : $canonicalRankKeys;
    $semitoneList = is_array($rankSemitones) ? array_values($rankSemitones) : [];
    $effectiveStaggerScale = is_numeric($staggerScale) ? (float) $staggerScale : -1;
@endphp

<div
    class="button-bank button-bank--treble button-bank--hex button-bank--rows-rtl {{ $flipY ? 'button-bank--flip-y' : '' }} {{ $flipX ? 'button-bank--flip-x' : '' }} button-bank--rows-{{ count($rankKeys) }}"
    data-direction="{{ $activeDirection }}"
    data-voice="treble"
    data-flip-y="{{ $flipY ? '1' : '0' }}"
    data-flip-x="{{ $flipX ? '1' : '0' }}"
    x-data="buttonBankClient({
        direction: @js($activeDirection),
        rankSemitones: @js($semitoneList),
    })"
    x-init="init()"
    x-on:destroy="destroy()"
>
    @foreach ($rankKeys as $pos => $rankKey)
        @php
            $rankSpec = is_array($rawTopologyRanks[$rankKey] ?? null) ? $rawTopologyRanks[$rankKey] : [];
            $rankTuning = is_array($rawTuningRanks[$rankKey] ?? null) ? $rawTuningRanks[$rankKey] : [];

            $pushLabels = is_array($rankTuning['push'] ?? null) ? array_values($rankTuning['push']) : [];
            $pullLabels = is_array($rankTuning['pull'] ?? null) ? array_values($rankTuning['pull']) : [];

            $configuredCount = isset($rankSpec['count']) ? (int) $rankSpec['count'] : null;
            $labelCount = max(count($pushLabels), count($pullLabels));
            $count = $configuredCount !== null && $configuredCount > 0 ? $configuredCount : $labelCount;

            $originalRankIndex = array_search($rankKey, $canonicalRankKeys, true);
            $originalRankIndex = $originalRankIndex === false ? $pos : $originalRankIndex;

            $rawStagger = $rankSpec['stagger'] ?? ($originalRankIndex % 2 === 1 ? 1 : 0);
            $stagger = (float) $rawStagger * $effectiveStaggerScale;
            $shift = (int) ($semitoneList[$originalRankIndex] ?? ($rankTuning['semitone_shift'] ?? 0));

            $indices = range(0, max(0, $count - 1));
            if ($flipX) {
                $indices = array_reverse($indices);
            }
        @endphp

        @if ($count > 0)
            <div
                class="button-row button-row--hex"
                data-rank="{{ $rankKey }}"
                data-row-index="{{ $pos }}"
                data-source-rank-index="{{ $originalRankIndex }}"
                style="--rank-index: {{ $pos }}; --source-rank-index: {{ $originalRankIndex }}; --rank-stagger: {{ $stagger }};"
            >
                @foreach ($indices as $i)
                    @php
                        $keyId = "treble-{$rankKey}-{$i}";
                        $pushLabel = $pushLabels[$i] ?? '—';
                        $pullLabel = $pullLabels[$i] ?? '—';
                        $activeLabel = $activeDirection === 'pull' ? $pullLabel : $pushLabel;
                    @endphp
                    <button
                        type="button"
                        class="accordion-button accordion-button--hex accordion-button--split-y"
                        :class="highlightClass('{{ $rankKey }}', {{ $i }}, 'treble')"
                        data-key="{{ $keyId }}"
                        data-voice="treble"
                        data-kind="note"
                        data-rank="{{ $rankKey }}"
                        data-index="{{ $i }}"
                        data-shift="{{ $shift }}"
                        data-push="{{ $pushLabel }}"
                        data-pull="{{ $pullLabel }}"
                    >
                        <span
                            class="button-half button-half--push {{ $activeDirection === 'push' ? 'is-active' : '' }}"
                            @pointerdown.stop.prevent="press('{{ $keyId }}', '{{ $pushLabel }}', {{ $originalRankIndex }}, { direction: 'push', voice: 'treble', kind: 'note' })"
                            @pointerup.stop="release()"
                            @pointercancel.stop="release()"
                        >
                            {{ $pushLabel }}
                        </span>
                        <span
                            class="button-half button-half--pull {{ $activeDirection === 'pull' ? 'is-active' : '' }}"
                            @pointerdown.stop.prevent="press('{{ $keyId }}', '{{ $pullLabel }}', {{ $originalRankIndex }}, { direction: 'pull', voice: 'treble', kind: 'note' })"
                            @pointerup.stop="release()"
                            @pointercancel.stop="release()"
                        >
                            {{ $pullLabel }}
                        </span>
                        <span class="sr-only">{{ $activeLabel }}</span>
                    </button>
                @endforeach
            </div>
        @endif
    @endforeach
</div>
