<?php

declare(strict_types=1);

namespace App\Services\Studio;

final class TuningPitchMapBuilder
{
    /**
     * @param array<int|string, mixed> $rows
     * @return array<string, array{key: string, label: string, direction: string, voice: string}>
     */
    public function fromRows(array $rows, string $voice = 'treble'): array
    {
        $map = [];
        $rowNumber = 0;

        foreach ($rows as $rIdx => $row) {
            $rowNumber++;

            if (!is_array($row)) {
                continue;
            }

            $rank = (string) ($row['rank'] ?? (is_string($rIdx) ? $rIdx : 'row' . $rowNumber));
            $buttons = is_array($row['buttons'] ?? null) ? $row['buttons'] : [];

            $buttonNumber = 0;
            foreach ($buttons as $bIdx => $btn) {
                $buttonNumber++;

                if (!is_array($btn)) {
                    continue;
                }

                $suffix = is_int($bIdx) ? $bIdx : ($buttonNumber - 1);
                $key = (string) ($btn['key'] ?? "{$voice}-{$rank}-{$suffix}");
                $label = (string) ($btn['code'] ?? $btn['label'] ?? strtoupper($voice[0]) . $buttonNumber);

                foreach (['push' => 'top', 'pull' => 'bottom'] as $dir => $field) {
                    $pitch = trim((string) ($btn[$field] ?? ''));
                    if ($pitch === '') {
                        continue;
                    }

                    $mapKey = "{$voice}:{$dir}:{$pitch}";
                    $map[$mapKey] ??= [
                        'key' => $key,
                        'label' => $label,
                        'direction' => $dir,
                        'voice' => $voice,
                    ];
                }
            }
        }

        return $map;
    }
}
