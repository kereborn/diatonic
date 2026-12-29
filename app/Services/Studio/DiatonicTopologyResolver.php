<?php

namespace App\Services\Studio;

class DiatonicTopologyResolver
{
    /**
     * @param  array<string, int>  $detectedTrebleRows
     * @param  array<string, mixed>  $tuningConfig
     * @return array{topology: string, meta: array<string, mixed>}
     */
    public function resolve(
        string $tuning,
        string $currentTopology,
        bool $preserveTopology,
        array $detectedTrebleRows,
        array $tuningConfig,
        int $bassSlotCount,
    ): array {
        $topologies = config('diatonic.topologies', []);
        $topologyKey = $preserveTopology && is_array($topologies[$currentTopology] ?? null)
            ? $currentTopology
            : $this->resolveTopologyKey($detectedTrebleRows, $tuningConfig, $topologies);

        $meta = is_array($topologies[$topologyKey] ?? null) ? $topologies[$topologyKey] : [];

        $rows = is_array($meta['rows'] ?? null) && $meta['rows'] !== []
            ? $meta['rows']
            : array_keys($detectedTrebleRows);

        $counts = is_array($meta['counts'] ?? null) ? $meta['counts'] : [];
        if (! $preserveTopology) {
            foreach ($detectedTrebleRows as $rank => $count) {
                if (! in_array($rank, $rows, true)) {
                    $rows[] = $rank;
                }
                if (! isset($counts[$rank])) {
                    $counts[$rank] = $count;
                }
            }
        }

        $bassPreset = $this->resolveBassPreset($tuningConfig, $meta, $bassSlotCount);

        return [
            'topology' => $topologyKey,
            'meta' => [
                'rows' => $rows,
                'hex' => (bool) ($meta['hex'] ?? false),
                'counts' => $counts,
                'stagger' => is_array($meta['stagger'] ?? null) ? $meta['stagger'] : [],
                'bass_layout' => $bassPreset['layout'],
                'bass_cols' => $bassPreset['cols'],
                'bass_rows' => $bassPreset['rows'],
                'bass_shape' => $bassPreset['shape'],
            ],
        ];
    }

    /**
     * @param  array<string, int>  $detectedRows
     * @param  array<string, mixed>  $tuningConfig
     * @param  array<string, mixed>  $topologies
     */
    protected function resolveTopologyKey(array $detectedRows, array $tuningConfig, array $topologies): string
    {
        $configured = $tuningConfig['topology'] ?? null;
        if (is_string($configured) && is_array($topologies[$configured] ?? null)) {
            return $configured;
        }

        return match (count($detectedRows)) {
            0, 1 => '1-row',
            2 => '2-row',
            3 => '3-row',
            default => '4-row',
        };
    }

    /**
     * @param  array<string, mixed>  $tuningConfig
     * @param  array<string, mixed>  $topologyMeta
     * @return array{layout: string, cols: int, rows: int, shape: string}
     */
    protected function resolveBassPreset(array $tuningConfig, array $topologyMeta, int $bassSlotCount): array
    {
        $presets = config('diatonic.bass_presets', [
            '1x2' => ['layout' => '1x2', 'cols' => 1, 'rows' => 2, 'shape' => 'square'],
            '2x2' => ['layout' => '2x2', 'cols' => 2, 'rows' => 2, 'shape' => 'square'],
            '3x2' => ['layout' => '3x2', 'cols' => 3, 'rows' => 2, 'shape' => 'square'],
            '1x4' => ['layout' => '1x4', 'cols' => 1, 'rows' => 4, 'shape' => 'square'],
            '2x4' => ['layout' => '2x4', 'cols' => 2, 'rows' => 4, 'shape' => 'square'],
            '3x4' => ['layout' => '3x4', 'cols' => 3, 'rows' => 4, 'shape' => 'square'],
            '2x6' => ['layout' => '2x6', 'cols' => 2, 'rows' => 6, 'shape' => 'square'],
            '3x6' => ['layout' => '3x6', 'cols' => 3, 'rows' => 6, 'shape' => 'square'],
            '4x6' => ['layout' => '4x6', 'cols' => 4, 'rows' => 6, 'shape' => 'hex'],
        ]);

        $configured = $tuningConfig['bass_layout'] ?? $topologyMeta['bass_layout'] ?? null;
        if (is_string($configured)) {
            $key = strtolower(trim($configured));
            if (isset($presets[$key])) {
                return $presets[$key];
            }
        }

        return match (true) {
            $bassSlotCount <= 2  => $presets['1x2'],
            $bassSlotCount <= 4  => $presets['1x4'],
            $bassSlotCount <= 6  => $presets['3x2'],
            $bassSlotCount <= 8  => $presets['2x4'],
            $bassSlotCount <= 12 => $presets['3x4'],
            $bassSlotCount <= 16 => $presets['2x6'],
            $bassSlotCount <= 18 => $presets['3x6'],
            default              => $presets['4x6'],
        };
    }
}
