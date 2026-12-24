@php
    $activeDirection = in_array($bellowsDirection ?? 'push', ['push', 'pull'], true)
        ? $bellowsDirection
        : 'push';

    $rawRanks = is_array($bassTuning['ranks'] ?? null) ? $bassTuning['ranks'] : [];
    if ($rawRanks === [] && is_array($bassTuning['cells'] ?? null)) {
        $rawRanks = [
            'bass' => [
                'push' => array_map(static fn ($c) => is_array($c) ? ($c['push'] ?? $c['label'] ?? null) : $c, $bassTuning['cells']),
                'pull' => array_map(static fn ($c) => is_array($c) ? ($c['pull'] ?? null) : null, $bassTuning['cells']),
            ],
        ];
    }
@endphp

<section
    class="topology-panel topology-panel--bass"
    wire:key="bass-{{ $bassTopologyKey }}-{{ $bassTuningKey }}"
    x-data="buttonBankClient({ direction: @js($activeDirection) })"
    x-init="init()"
    x-on:destroy="destroy()"
>
    <h2 class="topology-panel-title">Bass</h2>

    <div class="button-bank button-bank--bass" data-direction="{{ $activeDirection }}">
        @foreach ($rawRanks as $rankKey => $rankData)
            @php
                $pushLabels = is_array($rankData['push'] ?? null) ? array_values($rankData['push']) : [];
                $pullLabels = is_array($rankData['pull'] ?? null) ? array_values($rankData['pull']) : [];
                $count = max(count($pushLabels), count($pullLabels));
            @endphp

            @if ($count > 0)
                <div class="button-row" data-rank="{{ $rankKey }}">
                    @for ($i = 0; $i < $count; $i++)
                        @php
                            $keyId = "bass-{$rankKey}-{$i}";
                            $pushLabel = $pushLabels[$i] ?? '—';
                            $pullLabel = $pullLabels[$i] ?? '—';
                            $pushKind = str_starts_with(trim($pushLabel), '"') || str_starts_with(trim($pushLabel), "'") ? 'chord' : 'note';
                            $pullKind = str_starts_with(trim($pullLabel), '"') || str_starts_with(trim($pullLabel), "'") ? 'chord' : 'note';
                        @endphp
                        <button
                            type="button"
                            class="accordion-button"
                            :class="highlightClass('{{ $rankKey }}', {{ $i }}, 'bass')"
                            data-key="{{ $keyId }}"
                            data-voice="bass"
                            data-kind="{{ $pushKind === 'chord' || $pullKind === 'chord' ? 'chord' : 'note' }}"
                            data-rank="{{ $rankKey }}"
                            data-index="{{ $i }}"
                            data-push="{{ $pushLabel }}"
                            data-pull="{{ $pullLabel }}"
                        >
                            <span
                                class="button-half button-half--push"
                                @pointerdown.stop.prevent="press('{{ $keyId }}', '{{ $pushLabel }}', {{ $i }}, { direction: 'push', voice: 'bass', kind: '{{ $pushKind }}' })"
                                @pointerup.stop="release()"
                                @pointercancel.stop="release()"
                            >
                                {{ $pushLabel }}
                            </span>
                            <span
                                class="button-half button-half--pull"
                                @pointerdown.stop.prevent="press('{{ $keyId }}', '{{ $pullLabel }}', {{ $i }}, { direction: 'pull', voice: 'bass', kind: '{{ $pullKind }}' })"
                                @pointerup.stop="release()"
                                @pointercancel.stop="release()"
                            >
                                {{ $pullLabel }}
                            </span>
                        </button>
                    @endfor
                </div>
            @endif
        @endforeach
    </div>
</section>
