<div
    x-data="studioEngine({
        abc: @js($abc ?? ''),
        events: @js($events ?? []),
        bpm: @js($bpm ?? 120),
        bellowsDirection: @js($bellowsDirection ?? 'pull'),
        buttonRowMap: @js($buttonRowMap ?? []),
        pullButtonRowMap: @js($pullButtonRowMap ?? []),
        savedConfig: @js($savedConfig ?? []),
        mode: @js($mode ?? 'studio'),
    })"
    x-on:studio-sync.window="sync($event.detail?.payload ?? $event.detail ?? {})"
    wire:key="studio-{{ $tuning }}-{{ $bellowsDirection }}"
>
    {{-- Split-key bank, sheet canvas, and tablature rows --}}
</div>
