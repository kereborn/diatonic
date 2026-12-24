<?php

declare(strict_types=1);

namespace App\Support;

final class TuningRankExtractor
{
    /**
     * @param  array<string, mixed>  $tuning
     * @param  list<int>  $rankSemitones
     * @return array<string, array{push: list<string|null>, pull: list<string|null>, shift: int}>
     */
    public function extract(array $tuning, string $voice, array $rankSemitones): array
    {
        $ranks = $tuning['ranks'] ?? [];
        if (! is_array($ranks) || $ranks === []) {
            $cells = $tuning['cells'] ?? [];
            if (! is_array($cells) || $cells === []) {
                return [];
            }

            $push = [];
            $pull = [];
            foreach ($cells as $cell) {
                $push[] = is_array($cell) ? ($cell['push'] ?? $cell['label'] ?? null) : $cell;
                $pull[] = is_array($cell) ? ($cell['pull'] ?? null) : null;
            }

            return ['bass' => ['push' => $push, 'pull' => $pull, 'shift' => 0]];
        }

        $extracted = [];
        $idx = 0;

        foreach ($ranks as $rankKey => $rankData) {
            $shift = $voice === 'treble' ? (int) ($rankSemitones[$idx] ?? 0) : 0;
            $idx++;

            $extracted[(string) $rankKey] = [
                'push' => $this->normalizeLabels($rankData['push'] ?? []),
                'pull' => $this->normalizeLabels($rankData['pull'] ?? []),
                'shift' => $shift,
            ];
        }

        return $extracted;
    }

    /**
     * @param  list<mixed>  $labels
     * @return list<string|null>
     */
    public function transposeLabels(array $labels, int $semitones): array
    {
        $normalized = $this->normalizeLabels($labels);
        if ($semitones === 0) {
            return $normalized;
        }

        return array_map(static function (?string $label) use ($semitones): ?string {
            if ($label === null || $label === '' || $label === '—') {
                return $label;
            }

            $midi = PitchNormalizer::noteToMidi($label);
            if ($midi === null) {
                return $label;
            }

            return PitchNormalizer::midiToNote($midi + $semitones);
        }, $normalized);
    }

    /**
     * @param  list<mixed>  $labels
     * @return list<string|null>
     */
    private function normalizeLabels(array $labels): array
    {
        return array_map(
            static fn ($value): ?string => $value === null ? null : (string) $value,
            $labels,
        );
    }
}
