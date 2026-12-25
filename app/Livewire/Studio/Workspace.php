<?php

namespace App\Livewire\Studio;

use Livewire\Attributes\Layout;
use Livewire\Component;

#[Layout('components.layouts.app')]
class Workspace extends Component
{
    public string $topology = '2-row';
    public string $tuning = 'GC';
    public string $bellowsDirection = 'push';
    public string $voiceMode = 'both';
    public int $bpm = 120;

    public string $abcSource = <<<'ABC'
X:1
T:Sample Phrase
M:4/4
L:1/4
K:G
G A B c|d2 B2|
ABC;

    public array $trebleRows = [];
    public array $bassKeys = [];
    public array $tablatureEvents = [];

    public function mount(): void
    {
        $this->buildBanks();
        $this->parseAbc();
    }

    public function updatedAbcSource(): void
    {
        $this->validateOnly('abcSource', [
            'abcSource' => ['required', 'string', 'max:20000'],
        ]);

        $this->parseAbc();
    }

    public function updatedTopology(): void
    {
        $this->buildBanks();
    }

    public function updatedTuning(): void
    {
        $this->buildBanks();
        $this->parseAbc();
    }

    public function updatedVoiceMode(): void
    {
        $this->parseAbc();
    }

    public function newAbc(): void
    {
        $this->abcSource = "X:1\nT:Untitled\nM:4/4\nL:1/4\nK:C\nz4|";
        $this->parseAbc();
    }

    protected function buildBanks(): void
    {
        $tuningConfig = config("diatonic.tunings.{$this->tuning}", config('diatonic.tunings.GC', []));
        $topologyConfig = config("diatonic.topologies.{$this->topology}", ['rows' => ['row1', 'row2']]);
        $allowedRows = $topologyConfig['rows'] ?? ['row1', 'row2'];

        $trebleMap = $tuningConfig['treble'] ?? [];
        $bassMap = $tuningConfig['bass'] ?? [];

        $this->trebleRows = $this->hydrateBankRows($trebleMap, 'treble', $allowedRows, 'note');

        $bassRows = $this->hydrateBankRows($bassMap, 'bass', $allowedRows, 'note');
        $this->bassKeys = collect($bassRows)->flatten(1)->values()->all();
    }

    /**
     * @param  array<string, mixed>  $map
     * @param  list<string>  $allowedRows
     * @return array<string, list<array<string, mixed>>>
     */
    protected function hydrateBankRows(array $map, string $group, array $allowedRows, string $defaultKind): array
    {
        $grouped = [];

        foreach ($map as $slot => $entry) {
            if (! preg_match('/^(row\d+)-key(\d+)-(push|pull)$/', (string) $slot, $m)) {
                continue;
            }

            [, $rank, $keyNum, $dir] = $m;
            if (! in_array($rank, $allowedRows, true)) {
                continue;
            }

            $index = max(0, (int) $keyNum - 1);
            $normalized = is_array($entry)
                ? $entry
                : ['value' => (string) $entry, 'kind' => $defaultKind, 'label' => (string) $entry];

            $grouped[$rank][$index][$dir] = [
                'value' => (string) ($normalized['value'] ?? ''),
                'label' => (string) ($normalized['label'] ?? $normalized['value'] ?? '—'),
                'kind'  => (string) ($normalized['kind'] ?? $defaultKind),
            ];
        }

        $rows = [];
        foreach ($allowedRows as $rank) {
            if (! isset($grouped[$rank])) {
                continue;
            }
            ksort($grouped[$rank]);
            $rows[$rank] = [];

            foreach ($grouped[$rank] as $index => $pair) {
                $push = $pair['push'] ?? ['value' => '', 'label' => '—', 'kind' => $defaultKind];
                $pull = $pair['pull'] ?? ['value' => '', 'label' => '—', 'kind' => $defaultKind];

                $rows[$rank][] = [
                    'id'           => "{$group}-{$rank}-{$index}",
                    'rank'         => $rank,
                    'index'        => $index,
                    'kind'         => $push['kind'] ?? $defaultKind,
                    'topLabel'     => $push['label'],
                    'bottomLabel'  => $pull['label'],
                    'topValue'     => $push['value'],
                    'bottomValue'  => $pull['value'],
                ];
            }
        }

        return $rows;
    }


    protected function parseAbc(): void
    {
        $events = [];
        $lines = preg_split('/\R/', $this->abcSource) ?: [];
        $body = collect($lines)
            ->reject(fn (string $line) => preg_match('/^[A-Za-z]:/', trim($line)))
            ->implode(' ');

        if (preg_match_all('/([_^=]?[A-Ga-g][,\']*)(\d*)/', $body, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $idx => $match) {
                $rawNote = strtoupper($match[1][0] ?? 'C');
                $octave = ctype_lower($match[1][0] ?? '') ? 5 : 4;
                $beats = isset($match[2]) && $match[2] !== '' ? (float) $match[2] : 1.0;

                $events[] = [
                    'beats' => $beats,
                    'tie' => false,
                    'notes' => [
                        [
                            'key' => 'treble-row1-' . ($idx % 4),
                            'voice' => 'treble',
                            'kind' => 'note',
                            'rank' => 'row1',
                            'button' => ($idx % 4),
                            'note' => "{$rawNote}{$octave}",
                            'direction' => $this->bellowsDirection,
                            'beats' => $beats,
                        ],
                    ],
                ];
            }
        }

        $this->tablatureEvents = $events;
    }

    protected function findKeyForNote(string $note, string $direction): ?string
    {
        $tuningConfig = config("diatonic.tunings.{$this->tuning}", []);
        $trebleMap = $tuningConfig['treble'] ?? [];

        foreach ($trebleMap as $slot => $entry) {
            $val = is_array($entry) ? ($entry['value'] ?? '') : (string) $entry;
            if (strcasecmp($val, $note) === 0 && str_ends_with((string) $slot, "-{$direction}")) {
                if (preg_match('/^(row\d+)-key(\d+)-(push|pull)$/', (string) $slot, $m)) {
                    $index = max(0, (int) $m[2] - 1);
                    return "treble-{$m[1]}-{$index}";
                }
            }
        }

        return null;
    }


    public function render()
    {
        return view('livewire.studio.workspace');
    }
}
