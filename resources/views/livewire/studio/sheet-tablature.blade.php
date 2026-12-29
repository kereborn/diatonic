<section
    class="sheet-panel"
    x-show="visibility.sheet"
    x-cloak
    @studio-abc-change.window="scheduleSheetRender($event.detail.abc, { force: true })"
    @studio-engine-sync.window="scheduleSheetRender($event.detail.abc)"
>
    <div class="studio-panel__title no-print">Sheet Music &amp; Tablature</div>

    <div class="sheet-canvas" x-ref="sheetCanvas" wire:ignore></div>

    <div class="tab-strip">
        @foreach ($tablatureEvents as $index => $event)
            @php
                $notes = $event['notes'] ?? [];
                $primary = $notes[0] ?? null;
                $direction = ($primary['direction'] ?? 'push') === 'pull' ? 'pull' : 'push';
                $dirSymbol = $direction === 'push' ? '+' : '-';
                $labelText = collect($notes)->pluck('note')->filter()->join(' / ') ?: '—';
                $codeText = collect($notes)->map(function ($n) {
                    $prefix = ($n['voice'] ?? 'treble') === 'bass' ? 'B' : 'R';
                    $rankDigit = preg_replace('/\D+/', '', (string) ($n['rank'] ?? '1')) ?: '1';
                    $btn = (int) ($n['button'] ?? 0);
                    $sym = ($n['direction'] ?? 'push') === 'pull' ? '-' : '+';
                    return "{$prefix}{$rankDigit}{$btn}{$sym}";
                })->join(' ');
            @endphp

            <button
                type="button"
                class="tab-cell {{ $direction === 'pull' ? 'is-pull' : 'is-push' }}"
                :class="{ 'is-playing': activeIndex === {{ $index }} }"
                @click="jumpToEvent({{ $index }})"
            >
                <span class="tab-cell__note">{{ $labelText }}</span>
                <span class="tab-cell__code">{{ $codeText ?: $dirSymbol }}</span>
            </button>
        @endforeach
    </div>
</section>
