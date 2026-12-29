<?php

namespace App\Livewire\Studio;

use Livewire\Attributes\Layout;
use Livewire\Component;

#[Layout('components.layouts.app')]
class Workspace extends Component
{
    public string $topology = '2-row';
    public string $tuning = 'GC#_MP_KoenDaamen';
    public string $bellowsDirection = 'push';
    public string $voiceMode = 'both';
    public int $bpm = 110;

    public string $abcSource = <<<'ABC'
X:3
T:Grönsommarlåt
R:Polska
D:Hia hia ([[Grupper/Hoven Droven]])
N:Komponerad av Pedro Blom basist i Hoven Droven
O:Jämtland
Z:Håkan Lidén
M:3/4
L:1/8
K:A
"A" A>c e2 a2 | "A" gb/g/ a>e- e>c | "D" df/d/ "A" cB/A/ "E7" B>G | "A" A>c e3 c/d/ |
"A" (3e2 e2 e2 f>g | "A" (3a2 c'2 a2 e>c | "D" (3d2 f2 d2 "A" cB/A/ | "E7" B>G "A" A4 :|

|: "A" e>d c>A c>e | "A" e>d c>A c>e | "E7" B>c (3ded (3cBA | "E7" G>g g>f f>e |
"A" e>d c>A c>e | "A" e>d c>A c>e | "E7" B>c (3ded (3cBA | "E7" (3GBG "A" A4 :|]
ABC;

    public array $topologyMeta = [
        'rows' => ['row1', 'row2'],
        'hex' => false,
        'counts' => [],
        'stagger' => [],
        'bass_cols' => 4,
    ];

    public array $trebleRows = [];
    public array $bassKeys = [];
    public array $tablatureEvents = [];

    public function mount(): void
    {
        $this->syncTopologyToTuning();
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

    public function updatedTuning(): void
    {
        $this->syncTopologyToTuning();
        $this->buildBanks();
        $this->parseAbc();
    }

    public function updatedBellowsDirection(): void
    {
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

    protected function syncTopologyToTuning(): void
    {
        $tuningConfig = config("diatonic.tunings.{$this->tuning}", config('diatonic.tunings.GC', []));
        $trebleMap = $tuningConfig['treble'] ?? [];
        $bassMap = $tuningConfig['bass'] ?? [];

        $detectedRows = $this->detectRows($trebleMap, $bassMap);
        $topologyKey = $this->resolveTopologyKey($this->tuning, $detectedRows);

        $topologies = config('diatonic.topologies', []);
        $meta = $topologies[$topologyKey] ?? [
            'rows' => $detectedRows,
            'hex' => false,
            'counts' => [],
            'stagger' => [],
        ];

        $rows = $meta['rows'] ?? $detectedRows;
        $counts = $meta['counts'] ?? [];

        foreach ($detectedRows as $rank => $count) {
            if (! in_array($rank, $rows, true)) {
                $rows[] = $rank;
            }
            $counts[$rank] = max($counts[$rank] ?? 0, $count);
        }

        $bassCount = $this->countSlots($bassMap);
        $bassCols = match (true) {
            $bassCount >= 24 => 6,
            $bassCount >= 18 => 6,
            $bassCount >= 12 => 4,
            default => 4,
        };

        $this->topology = $topologyKey;
        $this->topologyMeta = [
            'rows' => $rows,
            'hex' => (bool) ($meta['hex'] ?? false),
            'counts' => $counts,
            'stagger' => $meta['stagger'] ?? [],
            'bass_cols' => $bassCols,
        ];
    }

    protected function resolveTopologyKey(string $tuning, array $detectedRows): string
    {
        $explicitMap = [
            'GC'                   => '2-row',
            'AD'                   => '2-row',
            'GC_11_10'             => '2-row',
            'DG_11_10'             => '2-row',
            'AD_11_10'             => '2-row',
            'GC#_11_10_2'          => '3-row',
            'GCF_12_11_10'         => '3-row',
            'GC#_MP_KoenDaamen'    => 'hex',
            'GC#_MP_MilleretPignol'=> 'hex',
            'DGCF_11_12_11_10'     => '4-row',
            'ADGC_11_12_11_10'     => '4-row',
        ];

        if (isset($explicitMap[$tuning]) && config("diatonic.topologies.{$explicitMap[$tuning]}")) {
            return $explicitMap[$tuning];
        }

        return match (count($detectedRows)) {
            0, 1 => '1-row',
            2 => '2-row',
            3 => '3-row',
            default => '4-row',
        };
    }

    /**
     * @return array<string, int>
     */
    protected function detectRows(array $trebleMap, array $bassMap): array
    {
        $rows = [];

        foreach ([$trebleMap, $bassMap] as $map) {
            foreach ($map as $slot => $entry) {
                if (preg_match('/^(row\d+)-key(\d+)-(push|pull)$/', (string) $slot, $m)) {
                    $rank = $m[1];
                    $keyNum = (int) $m[2];
                    $rows[$rank] = max($rows[$rank] ?? 0, $keyNum);
                }
            }
        }

        ksort($rows, SORT_NATURAL);

        return $rows;
    }

    protected function countSlots(array $map): int
    {
        $slots = [];
        foreach (array_keys($map) as $slot) {
            if (preg_match('/^(row\d+-key\d+)-(push|pull)$/', (string) $slot, $m)) {
                $slots[$m[1]] = true;
            }
        }

        return count($slots);
    }



    /**
     * @param  array<string, mixed>  $map
     * @param  list<string>  $allowedRows
     * @param  array<string, int>  $counts
     * @return array<string, list<array<string, mixed>>>
     */
    protected function hydrateBankRows(array $map, string $group, array $allowedRows, array $counts, string $defaultKind): array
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
            $rankPairs = $grouped[$rank] ?? [];
            $targetCount = $counts[$rank] ?? (empty($rankPairs) ? 0 : (max(array_keys($rankPairs)) + 1));

            if ($targetCount <= 0) {
                continue;
            }

            $rows[$rank] = [];
            for ($index = 0; $index < $targetCount; $index++) {
                $pair = $rankPairs[$index] ?? [];
                $push = $pair['push'] ?? ['value' => '', 'label' => '—', 'kind' => $defaultKind];
                $pull = $pair['pull'] ?? ['value' => '', 'label' => '—', 'kind' => $defaultKind];

                $rows[$rank][] = [
                    'id'          => "{$group}-{$rank}-{$index}",
                    'rank'        => $rank,
                    'index'       => $index,
                    'kind'        => $push['kind'] ?? $defaultKind,
                    'topLabel'    => $push['label'],
                    'bottomLabel' => $pull['label'],
                    'topValue'    => $push['value'],
                    'bottomValue' => $pull['value'],
                ];
            }
        }

        return $rows;
    }

    protected function parseAbc(): void
    {
        $compiler = app(\App\Services\Studio\AbcTablatureCompiler::class);
        $mapBuilder = app(\App\Services\Studio\TuningPitchMapBuilder::class);

        $pitchMap = array_merge(
            $mapBuilder->fromRows($this->trebleRows ?? [], 'treble'),
            $mapBuilder->fromRows($this->bassKeys ?? [], 'bass'),
        );

        $compiled = $compiler->compile(
            $this->abcSource,
            $pitchMap,
            $this->bellowsDirection ?: 'push',
        );

        $this->tablatureEvents = $compiled['events'];
    }


    public function render()
    {
        return view('livewire.studio.workspace');
    }

    public bool $mirrorBassY = true;

    protected function buildBanks(): void
    {
        $tuningConfig = config("diatonic.tunings.{$this->tuning}", config('diatonic.tunings.GC', []));
        $allowedRows = $this->topologyMeta['rows'] ?? [];
        $counts = $this->topologyMeta['counts'] ?? [];

        $trebleMap = is_array($tuningConfig['treble'] ?? null) ? $tuningConfig['treble'] : [];
        $bassMap = is_array($tuningConfig['bass'] ?? null) ? $tuningConfig['bass'] : [];

        $this->trebleRows = $this->hydrateBankRows($trebleMap, 'treble', $allowedRows, $counts, 'note');

        $bassRows = $this->hydrateBankRows($bassMap, 'bass', $allowedRows, [], 'note');
        $flatBass = collect($bassRows)->flatten(1)->values()->all();

        $rowsPerCol = max(1, (int) ($this->topologyMeta['bass_rows'] ?? 6));
        $columns = array_chunk($flatBass, $rowsPerCol);

        if ($this->mirrorBassY ?? true) {
            $columns = array_map(
                static fn (array $col): array => array_reverse($col),
                $columns,
            );
        }

        $this->bassKeys = collect($columns)->flatten(1)->values()->all();
    }


}
