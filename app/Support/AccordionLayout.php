<?php

namespace App\Support;

class AccordionLayout
{
    private const PITCH_TO_SEMITONE = [
        'C' => 0,
        'D' => 2,
        'E' => 4,
        'F' => 5,
        'G' => 7,
        'A' => 9,
        'B' => 11,
    ];

    private const SEMITONE_TO_PITCH = [
        0 => 'C',
        1 => 'C#',
        2 => 'D',
        3 => 'D#',
        4 => 'E',
        5 => 'F',
        6 => 'F#',
        7 => 'G',
        8 => 'G#',
        9 => 'A',
        10 => 'A#',
        11 => 'B',
    ];

    /**
     * @param  array<string, mixed>  $topology
     * @return array<int, array<int, array<string, mixed>>>
     */
    public static function computeSlots(array $topology): array
    {
        if (isset($topology['capacities']) || isset($topology['counts']) || isset($topology['stagger'])) {
            $capacities = array_values($topology['capacities'] ?? []);
            $counts = array_values($topology['counts'] ?? []);
            $staggers = array_values($topology['stagger'] ?? []);
            $rankCount = max(count($capacities), count($counts), count($staggers));

            if ($rankCount === 0) {
                return [];
            }

            $keys = ['row1', 'row2', 'row3', 'row4'];
            $slots = [];

            for ($rankIndex = 0; $rankIndex < $rankCount; $rankIndex++) {
                $capacity = (int) ($capacities[$rankIndex] ?? 0);
                $activeCount = (int) ($counts[$rankIndex] ?? $capacity);
                $offset = (float) ($staggers[$rankIndex] ?? 0.0);
                $rankKey = $keys[$rankIndex] ?? 'row'.($rankIndex + 1);

                $rankSlots = [];
                for ($i = 0; $i < $capacity; $i++) {
                    $rankSlots[] = [
                        'rank' => $rankKey,
                        'index' => $i,
                        'active' => $i < $activeCount,
                        'offset' => $offset,
                    ];
                }

                $slots[] = $rankSlots;
            }

            return $slots;
        }

        $ranks = $topology['ranks'] ?? [];
        if (! is_array($ranks)) {
            return [];
        }

        $slots = [];
        foreach (['row1', 'row2', 'row3', 'row4'] as $rankIndex => $key) {
            $rank = $ranks[$key] ?? null;
            if (! is_array($rank)) {
                continue;
            }

            $count = (int) ($rank['count'] ?? 0);
            if ($count <= 0) {
                continue;
            }

            $offset = (float) ($rank['stagger'] ?? 0.0);
            $rankSlots = [];
            for ($i = 0; $i < $count; $i++) {
                $rankSlots[] = [
                    'rank' => $key,
                    'index' => $i,
                    'active' => true,
                    'offset' => $offset,
                ];
            }

            $slots[] = $rankSlots;
        }

        return $slots;
    }

    public static function transposeSemitone(string $note, int $semitones): string
    {
        $trimmed = trim($note);
        if ($trimmed === '' || ! preg_match('/^([A-Ga-g])([#b]?)(-?\d+)$/', $trimmed, $m)) {
            return $note;
        }

        if ($semitones === 0) {
            return $note;
        }

        $letter = strtoupper($m[1]);
        $acc = $m[2];
        $octave = (int) $m[3];

        $accOffset = match ($acc) {
            '#' => 1,
            'b' => -1,
            default => 0,
        };

        $midi = ($octave + 1) * 12 + self::PITCH_TO_SEMITONE[$letter] + $accOffset + $semitones;
        $newOctave = intdiv($midi, 12) - 1;
        $pc = $midi % 12;
        if ($pc < 0) {
            $pc += 12;
            $newOctave--;
        }

        return self::SEMITONE_TO_PITCH[$pc].$newOctave;
    }
}
