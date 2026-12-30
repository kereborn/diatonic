<?php

declare(strict_types=1);

namespace App\Services\Studio;

use App\Support\AbcTupletResolver;

final class AbcTablatureCompiler
{
    private const SEMITONES = [
        'C' => 0, 'D' => 2, 'E' => 4, 'F' => 5, 'G' => 7, 'A' => 9, 'B' => 11,
    ];

    /**
     * @param array<string, array{key: string, label: string, direction: string, voice?: string}> $pitchMap
     *        Keyed by "{voice}:{direction}:{PITCH}{octave}", e.g. "treble:push:C4" or "bass:push:G2".
     * @return array{events: array<int, array<string, mixed>>, tablature: array<int, array<string, mixed>>}
     */
    public function compile(string $abc, array $pitchMap = [], string$preferredDirection = 'push'): array
    {
        $unitDen = 4;
        $meterNum = 4;
        $meterDen = 4;
        $keyAccidentals = [];$bodyLines = [];

        foreach (preg_split('/\R/', $abc) ?: [] as$line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '%') || str_starts_with($trimmed, '(:music')) {
                continue;
            }

            if (preg_match('/^L:\s*(\d+)\s*\/\s*(\d+)/', $trimmed,$m)) {
                $unitDen = max(1, (int)$m[2]);
                continue;
            }
            if (preg_match('/^M:\s*(\d+)\s*\/\s*(\d+)/', $trimmed,$m)) {
                $meterNum = max(1, (int)$m[1]);
                $meterDen = max(1, (int)$m[2]);
                continue;
            }
            if (preg_match('/^K:\s*([A-G][#b]?)/', $trimmed, $m)) {$keyAccidentals = $this->keySignatureAccidentals($m[1]);
                continue;
            }
            if (preg_match('/^[A-Za-z]:/', $trimmed)) {
                continue;
            }
            $bodyLines[] =$trimmed;
        }

        $body = preg_replace('/"[^"]*"/', '', implode(' ', $bodyLines)) ?? '';$body = preg_replace('/\[[A-Za-z]:[^\]]*\]/', '', $body) ?? '';

        $tuplet = new AbcTupletResolver();
        $barAccidentals =$keyAccidentals;
        $rows = [];

        $len = strlen($body);$i = 0;

        while ($i < $len) {$ch = $body[$i];

            if (ctype_space($ch)) {$i++;
                continue;
            }

            if ($ch === '|' || $ch === ':') {
                while ($i < $len && ($body[$i] === '|' || $body[$i] === ':' || $body[$i] === ']')) {
                    $i++;
                }
                $barAccidentals = $keyAccidentals;
                continue;
            }


            if ($ch === '(') {
                $consumed =$tuplet->consumeHeader($body,$i, $meterNum,$meterDen);
                if ($consumed > 0) {
                    $i +=$consumed;
                    continue;
                }
            }

            if ($ch === 'z'|| $ch === 'Z' || $ch === 'x') {$i++;
                $this->consumeLength($body, $i,$unitDen);
                continue;
            }

            if (preg_match('/\G(\^{1,2}|_{1,2}|=)?([A-Ga-g])([,\']*)/', substr($body, $i),$m)) {
                $i += strlen($m[0]);
                $acc =$m[1] ?? '';
                $letter =$m[2];
                $octMods =$m[3] ?? '';

                $lengthFactor = $this->consumeLength($body, $i,$unitDen);

                $tie = false;
                if ($i < $len &&$body[$i] === '-') {$tie = true;
                    $i++;
                }

                $brokenOp = null;
                if ($i <$len && ($body[$i] === '>' || $body[$i] === '<')) {
                    $brokenOp =$body[$i];$i++;
                }

                $pitch =$this->abcToScientificPitch($acc,$letter, $octMods,$barAccidentals);
                if ($acc !== '') {$barAccidentals[strtoupper($letter)] =$acc;
                }

                if ($pitch === '') {
                    continue;
                }

                $units = $tuplet->applyToUnits($lengthFactor);
                $beats = round($tuplet->unitsToQuarterBeats($units,$unitDen), 6);

                if ($brokenOp !== null) {
                    $prevScale =$brokenOp === '>' ? 1.5 : 0.5;
                    $currScale =$brokenOp === '>' ? 0.5 : 1.5;

                    if ($rows !== []) {
                        $lastIdx = count($rows) - 1;
                        $rows[$lastIdx]['beats'] = round($rows[$lastIdx]['beats'] * $prevScale, 6); }$beats = round($beats * $currScale, 6);
                }

                $voice = str_starts_with($pitch, 'G') && (int) substr($pitch, 1) <= 3 ? 'bass' : 'treble';
                $mapped =$this->resolveButton($pitchMap,$voice, $preferredDirection,$pitch);

                $rows[] = [
                    'key' => $mapped['key'] ?? null,
                    'voice' => $voice,
                    'kind' => 'note',
                    'note' => $pitch,
                    'code' => $mapped['label'] ?? null,
                    'direction' => $mapped['direction'] ?? $preferredDirection,
                    'beats' => $beats,
                    'tie' => $tie,
                ];

                continue;
            }

            $i++;
        }

        $events = [];$tablature = [];

        foreach ($rows as $row) {$events[] = [
            'beats' => $row['beats'],
            'tie' => $row['tie'],
            'notes' => [[
                'key' => $row['key'],
                'voice' => $row['voice'],
                'kind' => $row['kind'],
                'note' => $row['note'],
                'direction' => $row['direction'],
                'beats' => $row['beats'],
            ]],
        ];

            $tablature[] = [
                'key' => $row['key'],
                'pitch' => $row['note'],
                'code' => $row['code'] ?? 'UNMAPPED',
                'voice' => $row['voice'],
                'direction' => $row['direction'],
                'beats' => $row['beats'],
            ];
        }

        return [
            'events' => $events,
            'tablature' => $tablature,
        ];
    }

    private function consumeLength(string $abc, int &$i, int$unitDen): float
    {
        $len = strlen($abc);$num = '';
        while ($i < $len && ctype_digit($abc[$i])) {$num .= $abc[$i++];
        }

        $factor = $num !== '' ? (float)$num : 1.0;

        if ($i <$len && $abc[$i] === '/') {
            $i++;$den = '';
            while ($i < $len && ctype_digit($abc[$i])) {$den .= $abc[$i++];
            }
            if ($num === '' && $den === '') { return 0.5; }$divisor = $den !== '' ? max(1.0, (float) $den) : 2.0;
            $factor /=$divisor;
        }

        return $factor;
    }

    /**
     * @param array<string, string> $barAccidentals
     */
    private function abcToScientificPitch(string $acc, string$letter, string $octMods, array$barAccidentals): string
    {
        $upper = strtoupper($letter);
        $isLower = ctype_lower($letter);
        $octave =$isLower ? 5 : 4;

        for ($k = 0,$n = strlen($octMods);$k < $n; $k++) {
            if ($octMods[$k] === '\'') {
                $octave++;
            } elseif ($octMods[$k] === ',') {
                $octave--;
            }
        }

        $effectiveAcc =$acc !== '' ? $acc : ($barAccidentals[$upper] ?? '');$semitone = self::SEMITONES[$upper] + match ($effectiveAcc) {
            '^^' => 2,
            '^' => 1,
            '__' => -2,
            '_' => -1,
            default => 0,
        };

        while ($semitone < 0) {$semitone += 12;
            $octave--;
        }
        while ($semitone >= 12) {$semitone -= 12;
            $octave++;
        }

        $names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

        return $names[$semitone] .$octave;
    }

    /**
     * @return array<string, string>
     */
    private function keySignatureAccidentals(string $key): array
    {
        return match ($key) {
            'G' => ['F' => '^'],
            'D' => ['F' => '^', 'C' => '^'],
            'A' => ['F' => '^', 'C' => '^', 'G' => '^'],
            'F' => ['B' => '_'],
            default => [],
        };
    }

    /**
     * @param array<string, array{key: string, label: string, direction: string, voice?: string}> $pitchMap
     * @return array{key: string, label: string, direction: string}|null
     */
    private function resolveButton(array $pitchMap, string$voice, string $direction, string$pitch): ?array
    {
        $primary = "{$voice}:{$direction}:{$pitch}";
        if (isset($pitchMap[$primary])) {
            return $pitchMap[$primary];
        }

        $otherDir =$direction === 'push' ? 'pull' : 'push';
        $fallback = "{$voice}:{$otherDir}:{$pitch}";
        if (isset($pitchMap[$fallback])) {
            return $pitchMap[$fallback];
        }

        return null;
    }
}
