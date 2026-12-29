@props([
    'id',
    'group' => 'treble',
    'rank' => 'row1',
    'index' => 0,
    'topLabel' => '—',
    'bottomLabel' => '—',
    'topValue' => '',
    'bottomValue' => '',
    'direction' => 'push',
    'kind' => 'note',
    'orientation' => 'horizontal',
])

@php
    $hasTop = filled($topValue);
    $hasBottom = filled($bottomValue);
    $isEmpty = ! $hasTop && ! $hasBottom;
    $resolvedTopLabel = $hasTop && filled($topLabel) ? $topLabel : '—';
    $resolvedBottomLabel = $hasBottom && filled($bottomLabel) ? $bottomLabel : '—';
@endphp

<button
    type="button"
    id="{{ $id }}"
    @class(['split-key', 'split-key--empty' => $isEmpty])
    data-key="{{ $id }}"
    data-group="{{ $group }}"
    data-rank="{{ $rank }}"
    data-index="{{ (int) $index }}"
    data-top="{{ $hasTop ? $topValue : '' }}"
    data-bottom="{{ $hasBottom ? $bottomValue : '' }}"
    data-direction="{{ $direction }}"
    data-kind="{{ $kind }}"
    data-orientation="{{ $orientation }}"
    data-empty="{{ $isEmpty ? 'true' : 'false' }}"
    :data-orientation="keyOrientation ?? '{{ $orientation }}'"
    @if ($isEmpty)
        disabled
    aria-disabled="true"
    tabindex="-1"
    @else
        :class="classFor('{{ $id }}')"
    @pointerdown="onPointerDown($event, $el)"
    @pointerup="onPointerUp($event)"
    @pointercancel="onPointerUp($event)"
    @pointerleave="onPointerLeave($event, $el)"
    @contextmenu.prevent
    @endif
>
    <span class="split-key__half split-key__half--top" aria-hidden="true">{{ $resolvedTopLabel }}</span>
    <span class="split-key__half split-key__half--bottom" aria-hidden="true">{{ $resolvedBottomLabel }}</span>
</button>
