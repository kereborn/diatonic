<?php

namespace App\Services\Studio;

class BankHydrator
{
    /**
     * @param  array<string, mixed>  $map
     * @return array<string, int>
     */
    public function detectRows(array $map): array
    {
        $rows = [];

        foreach ($this->groupSlotPairs($map) as $slotKey => $_pair) {
            if (preg_match('/^(row\d+)-key(\d+)$/', $slotKey, $m)) {
                $rank = $m[1];
                $keyNum = (int) $m[2];
                $rows[$rank] = max($rows[$rank] ?? 0, $keyNum);
            }
        }

        ksort($rows, SORT_NATURAL);

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $map
     * @return array<string, array{push?: array<string, mixed>, pull?: array<string, mixed>}>
     */
    public function groupSlotPairs(array $map): array
    {
        $pairs = [];

        foreach ($map as $slot => $entry) {
            if (! preg_match('/^(row\d+-key\d+)-(push|pull)$/', (string) $slot, $m)) {
                continue;
            }

            [, $slotKey, $dir] = $m;
            $normalized = is_array($entry)
                ? $entry
                : ['value' => (string) $entry, 'label' => (string) $entry, 'kind' => 'note'];

            $pairs[$slotKey][$dir] = [
                'value' => (string) ($normalized['value'] ?? ''),
                'label' => (string) ($normalized['label'] ?? $normalized['value'] ?? '—'),
                'kind'  => (string) ($normalized['kind'] ?? 'note'),
            ];
        }

        return $pairs;
    }

    /**
     * @param  array<string, mixed>  $tuningConfig
     * @param  array<string, mixed>  $topologyMeta
     * @return array{trebleRows: array<string, list<array<string, mixed>>>, bassKeys: list<array<string, mixed>>}
     */
    public function hydrateBanks(
        array $tuningConfig,
        array $topologyMeta,
        string $labelMode,
        bool $mirrorBassY,
    ): array {
        $allowedRows = $topologyMeta['rows'] ?? [];
        $counts = $topologyMeta['counts'] ?? [];

        $trebleMap = is_array($tuningConfig['treble'] ?? null) ? $tuningConfig['treble'] : [];
        $bassMap = is_array($tuningConfig['bass'] ?? null) ? $tuningConfig['bass'] : [];

        $trebleRows = $this->hydrateBankRows($trebleMap, 'treble', $allowedRows, $counts, 'note', $labelMode);

        $bassRows = $this->hydrateBankRows($bassMap, 'bass', [], [], 'note', $labelMode);
        $flatBass = collect($bassRows)->flatten(1)->values()->all();

        $rowsPerCol = max(1, (int) ($topologyMeta['bass_rows'] ?? 4));
        $colsCount = max(1, (int) ($topologyMeta['bass_cols'] ?? 2));
        $targetSlots = $rowsPerCol * $colsCount;

        $flatBass = array_slice($flatBass, 0, $targetSlots);
        while (count($flatBass) < $targetSlots) {
            $idx = count($flatBass);
            $flatBass[] = [
                'id'          => "bass-empty-{$idx}",
                'rank'        => 'empty',
                'index'       => $idx,
                'kind'        => 'empty',
                'topLabel'    => '—',
                'bottomLabel' => '—',
                'topValue'    => '',
                'bottomValue' => '',
            ];
        }

        $columns = array_chunk($flatBass, $rowsPerCol);

//        if ($mirrorBassY) {
//            $columns = array_map(
//                static fn (array $col): array => array_reverse($col),
//                $columns,
//            );
//        }

        return [
            'trebleRows' => $trebleRows,
            'bassKeys' => collect($columns)->flatten(1)->values()->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $map
     * @param  list<string>  $allowedRows
     * @param  array<string, int>  $counts
     * @return array<string, list<array<string, mixed>>>
     */
    protected function hydrateBankRows(
        array $map,
        string $group,
        array $allowedRows,
        array $counts,
        string $defaultKind,
        string $labelMode,
    ): array {
        $grouped = [];

        foreach ($this->groupSlotPairs($map) as $slotKey => $pair) {
            if (! preg_match('/^(row\d+)-key(\d+)$/', $slotKey, $m)) {
                continue;
            }

            [, $rank, $keyNum] = $m;
            if ($allowedRows !== [] && ! in_array($rank, $allowedRows, true)) {
                continue;
            }

            $index = max(0, (int) $keyNum - 1);
            $grouped[$rank][$index] = $pair;
        }

        $rowsToBuild = $allowedRows !== [] ? $allowedRows : array_keys($grouped);
        $rows = [];

        foreach ($rowsToBuild as $rank) {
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
                    'topLabel'    => $this->formatLabel($push, $labelMode),
                    'bottomLabel' => $this->formatLabel($pull, $labelMode),
                    'topValue'    => $push['value'],
                    'bottomValue' => $pull['value'],
                ];
            }
        }

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $side
     */
    protected function formatLabel(array $side, string $labelMode): string
    {
        $label = (string) ($side['label'] ?? '');
        $value = (string) ($side['value'] ?? '');

        return match ($labelMode) {
            'value' => $value !== '' ? $value : ($label !== '' ? $label : '—'),
            default => $label !== '' ? $label : ($value !== '' ? $value : '—'),
        };
    }

    /**
     * @param  array<string, list<array<string, mixed>>>  $trebleRows
     * @return array<string, string>  e.g. ['A4' => '1R1', 'E5' => '6R1']
     */

    /**
     * @param  array<string, list<array<string, mixed>>>  $trebleRows
     * @return array<string, string>  e.g. ['A4' => '1R1', 'E5' => '6R1']
     */
    public function buildTabButtonRowMap(array $trebleRows, string $direction = 'push'): array
    {
        $map = [];

        foreach ($trebleRows as $rank => $keys) {
            $rowNum = (int) preg_replace('/\D+/', '', (string) $rank);
            if ($rowNum <= 0 || ! is_array($keys)) {
                continue;
            }

            foreach ($keys as $key) {
                if (! is_array($key)) {
                    continue;
                }

                $pitch = $direction === 'pull'
                    ? ($key['bottomValue'] ?? '')
                    : ($key['topValue'] ?? '');

                $normalized = $this->normalizePitch((string) $pitch);
                if ($normalized === '') {
                    continue;
                }

                $buttonNr = ((int) ($key['index'] ?? 0)) + 1;
                $code = "{$buttonNr}R{$rowNum}";

                $map[$normalized] ??= $code;

                foreach ($this->enharmonicVariants($normalized) as $variant) {
                    $map[$variant] ??= $code;
                }
            }
        }

        return $map;
    }

    protected function normalizePitch(string $pitch): string
    {
        $pitch = strtoupper(trim($pitch));
        if (! preg_match('/^([A-G])([#B]?)(-?\d+)$/', $pitch, $m)) {
            return '';
        }

        return $m[1] . $m[2] . $m[3];
    }

    /**
     * @return list<string>
     */
    protected function enharmonicVariants(string $pitch): array
    {
        if (! preg_match('/^([A-G])([#B])(-?\d+)$/', $pitch, $m)) {
            return [];
        }

        [, $letter, $acc, $oct] = $m;
        $pair = $acc === '#' ? "{$letter}#" : "{$letter}B";

        $map = [
            'C#' => 'DB', 'DB' => 'C#',
            'D#' => 'EB', 'EB' => 'D#',
            'F#' => 'GB', 'GB' => 'F#',
            'G#' => 'AB', 'AB' => 'G#',
            'A#' => 'BB', 'BB' => 'A#',
        ];

        $alt = $map[$pair] ?? null;

        return $alt ? [$alt . $oct] : [];
    }

    /**
     * @param  array<string, list<array<string, mixed>>>  $trebleRows
     * @return array{push: array<string, string>, pull: array<string, string>}
     */
    public function buildTabButtonRowMaps(array $trebleRows): array
    {
        return [
            'push' => $this->buildTabButtonRowMap($trebleRows, 'push'),
            'pull' => $this->buildTabButtonRowMap($trebleRows, 'pull'),
        ];
    }


}
