@props([
    'keyId',
    'voice' => 'treble',
    'pushLabel' => '—',
    'pullLabel' => '—',
    'wrapperClass' => 'accordion-button accordion-button--dual',
    'appendOnClick' => false,
])

@php
    $pushText = filled($pushLabel) ? (string) $pushLabel : '—';
    $pullText = filled($pullLabel) ? (string) $pullLabel : '—';
    $pushDisabled = $pushText === '—';
    $pullDisabled = $pullText === '—';
@endphp

<div
    {{ $attributes->merge([
        'class' => $wrapperClass,
        'data-key' => $keyId,
    ]) }}
    :class="{
        'is-push': (highlightedKeys[@js($keyId)] ?? null) === 'push',
        'is-pull': (highlightedKeys[@js($keyId)] ?? null) === 'pull',
    }"
>
    <button
        type="button"
        @disabled($pushDisabled)
        @if ($appendOnClick)
            @click.stop="playNote(@js($pushText), @js($voice), 'push', @js($keyId))"
        wire:click="appendNote(@js($pushText))"
        @else
            @click.stop="playNote(@js($pushText), @js($voice), 'push', @js($keyId))"
        @endif
        class="button-half button-half--push"
    >
        {{ $pushText }}
    </button>

    <button
        type="button"
        @disabled($pullDisabled)
        @if ($appendOnClick)
            @click.stop="playNote(@js($pullText), @js($voice), 'pull', @js($keyId))"
        wire:click="appendNote(@js($pullText))"
        @else
            @click.stop="playNote(@js($pullText), @js($voice), 'pull', @js($keyId))"
        @endif
        class="button-half button-half--pull"
    >
        {{ $pullText }}
    </button>
</div>
