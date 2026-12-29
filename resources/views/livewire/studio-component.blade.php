<div
    x-data="studioEngine({
        abc: @js($abc),
        events: @js($events),
        bpm: @js($bpm),
        bellowsDirection: @js($bellowsDirection),
    })"
    x-on:studio-sync.window="sync($event.detail?.payload ?? $event.detail ?? {})"
    wire:key="studio-{{ $tuning }}-{{ $bellowsDirection }}"
>
    {{-- Split-key bank, sheet canvas, and tablature rows --}}
</div>
