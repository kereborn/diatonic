<div class="tab-grid" wire:key="tab-{{ md5($abc . '|' . $tuning . '|' . $bellowsDirection) }}">
    @foreach ($tablature as $idx => $row)
        @php
            $pitch = $row['pitch'] ?? null;
            $code = $row['code'] ?? null;
        @endphp
        @if (is_string($pitch) && $pitch !== '')
            <div
                class="tab-cell"
                wire:key="tab-cell-{{ $idx }}"
                data-key="{{ $row['key'] ?? '' }}"
            >
                <span class="tab-pitch">{{ $pitch }}</span>
                <span class="tab-code">{{ filled($code) ? $code : 'UNMAPPED' }}</span>
            </div>
        @endif
    @endforeach
</div>
