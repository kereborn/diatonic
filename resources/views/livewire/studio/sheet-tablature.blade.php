<section class="topology-panel">
    <h2 class="topology-panel-title">Sheet Music &amp; Tablature</h2>
    <div x-ref="sheetCanvas" wire:ignore class="sheet-canvas"></div>

    <div class="tab-strip">
        @forelse ($tablatureEvents as $index => $event)
            @php
                $first = $event['notes'][0] ?? null;
                $dir = $first['direction'] ?? 'unmapped';
                $rankCode = match ($first['rank'] ?? null) {
                    'row1' => 'R1',
                    'row2' => 'R2',
                    'row3' => 'R3',
                    'row4' => 'R4',
                    'bass' => 'B',
                    default => '?',
                };
                $btnNum = $first['button'] ?? '';
                $sign = match ($dir) {
                    'push' => '+',
                    'pull' => '-',
                    default => '',
                };
            @endphp
            <span
                class="tab-cell"
                :class="{
                    'is-playing': activeIndex === {{ $index }},
                    'is-push': @js($dir) === 'push',
                    'is-pull': @js($dir) === 'pull',
                }"
            >
                {{ $first['note'] ?? '' }}
                @if ($btnNum !== '')
                    <strong>{{ $rankCode }}{{ $btnNum }}{{ $sign }}</strong>
                @endif
            </span>
        @empty
            <span class="topology-field">No resolvable notes in current ABC source.</span>
        @endforelse
    </div>
</section>
