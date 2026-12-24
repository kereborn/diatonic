<?php

declare(strict_types=1);

namespace App\Support;

final class AbcTablatureResolver
{
    public static function noteToMidi(string $note): ?int
    {
        return (new self())->pitchToMidi($note);
    }

    /**
     * @param  array<int, array<string, mixed>>  $events
     * @param  array<string, mixed>  $trebleTuning
     * @param  array<string, mixed>  $bassTuning
     * @param  array<int|string, int|float>  $rankSemitones
     * @return array<int, array<string, mixed>>
     */
    public static function resolveEvents(
        array $events,
        array $trebleTuning = [],
        array $bassTuning = [],
        array $rankSemitones = [],
        string $voiceMode = 'both',
        string $preferredDirection = 'push',
    ): array {
        return (new self())->resolve(
            events: $events,
            tuning: [
                'treble' => $trebleTuning,
                'bass' => $bassTuning,
                'rank_semitones' => $rankSemitones,
            ],
            voiceMode: $voiceMode,
            preferredDirection: $preferredDirection,
        );
    }

    /**
     * @param  array<int, array<string, mixed>>  $events
     * @param  array<string, mixed>  $tuning
     * @return array<int, array<string, mixed>>
     */
    public function resolve(
        array $events,
        array $tuning,
        string $voiceMode = 'both',
        string $preferredDirection = 'push',
    ): array {
        $trebleRanks = $this->normalizeRowRanks(
            is_array($tuning['treble'] ?? null) ? $tuning['treble'] : []
        );
        $bassRanks = $this->normalizeRowRanks(
            is_array($tuning['bass'] ?? null) ? $tuning['bass'] : []
        );

        $rankSemitones = is_array($tuning['rank_semitones'] ?? null)
            ? $tuning['rank_semitones']
            : (is_array($tuning['semitones'] ?? null) ? $tuning['semitones'] : []);

        if ($rankSemitones !== []) {
            $keys = array_keys($trebleRanks);
            $pos = 0;

            foreach ($rankSemitones as $keyOrIndex => $shift) {
                $targetKey = null;

                if (is_int($keyOrIndex)) {
                    $targetKey = $keys[$keyOrIndex] ?? ('row' . ($keyOrIndex + 1));
                } else {
                    $normalized = $this->normalizeRankKey((string) $keyOrIndex);
                    if (array_key_exists($normalized, $trebleRanks)) {
                        $targetKey = $normalized;
                    } elseif (array_key_exists($pos, array_values($keys))) {
                        $targetKey = $keys[$pos];
                    }
                }

                if ($targetKey !== null && isset($trebleRanks[$targetKey]) && is_array($trebleRanks[$targetKey])) {
                    $trebleRanks[$targetKey]['semitone_shift'] = (int) $shift;
                }

                $pos++;
            }
        }

        $resolved = [];

        foreach ($events as $event) {
            $voice = (string) ($event['voice'] ?? 'treble');

            if ($voiceMode !== 'both' && $voice !== $voiceMode) {
                continue;
            }

            $notes = [];
            foreach (($event['notes'] ?? []) as $token) {
                $notes[] = $this->resolveToken(
                    token: $token,
                    voice: $voice,
                    trebleRanks: $trebleRanks,
                    bassRanks: $bassRanks,
                    preferredDirection: $preferredDirection,
                );
            }

            $resolved[] = [...$event, 'notes' => $notes];
        }

        return $resolved;
    }

    /**
     * @param  array<string, mixed>  $source
     * @return array<string, array<string, mixed>>
     */
    private function normalizeRowRanks(array $source): array
    {
        if ($source === []) {
            return [];
        }

        foreach (['ranks', 'rows', 'layout', 'keyboard', 'treble', 'bass', 'tuning'] as $wrapper) {
            if (is_array($source[$wrapper] ?? null) && $source[$wrapper] !== []) {
                return $this->normalizeRowRanks($source[$wrapper]);
            }
        }

        if (is_array($source['buttons'] ?? null) && $source['buttons'] !== []) {
            $out = [];
            foreach (array_values($source['buttons']) as $idx => $row) {
                $out['row' . ($idx + 1)] = [
                    'push' => is_array($row) ? array_map(static fn ($b) => is_array($b) ? ($b['push'] ?? null) : $b, $row) : [],
                    'pull' => is_array($row) ? array_map(static fn ($b) => is_array($b) ? ($b['pull'] ?? null) : null, $row) : [],
                ];
            }

            return $out;
        }

        $out = [];
        $pos = 0;
        foreach ($source as $key => $spec) {
            if (! is_array($spec)) {
                continue;
            }

            $rowKey = is_int($key) ? 'row' . ($pos + 1) : $this->normalizeRankKey((string) $key);
            $out[$rowKey] = $spec;
            $pos++;
        }

        return $out;
    }

    private function normalizeRankKey(string $key): string
    {
        if (preg_match('/^row(\d+)$/i', trim($key), $m) === 1) {
            return 'row' . (int) $m[1];
        }

        return trim($key);
    }

    /**
     * @param  array<string, array<string, mixed>>  $trebleRanks
     * @param  array<string, array<string, mixed>>  $bassRanks
     * @return array<string, mixed>
     */
    private function resolveToken(
        mixed $token,
        string $voice,
        array $trebleRanks,
        array $bassRanks,
        string $preferredDirection,
    ): array {
        $raw = is_array($token) ? (string) ($token['note'] ?? '') : (string) $token;
        $clean = trim($raw, "\"'");
        $isQuotedChord = preg_match('/^(["\']).+\1$/', trim($raw)) === 1;

        $unmapped = [
            'note' => $clean,
            'voice' => $voice,
            'rank' => null,
            'button' => null,
            'direction' => 'unmapped',
            'mapped' => false,
        ];

        if ($voice === 'treble' && $isQuotedChord) {
            return $unmapped;
        }

        $match = $voice === 'bass'
            ? $this->matchBass($clean, $bassRanks, $preferredDirection)
            : $this->matchTreble($clean, $trebleRanks, $preferredDirection);

        if ($match === null) {
            return $unmapped;
        }

        return [
            'note' => $clean,
            'voice' => $voice,
            'rank' => $match['rank'],
            'button' => $match['button'],
            'direction' => $match['direction'],
            'mapped' => true,
        ];
    }

    /**
     * @param  array<string, array<string, mixed>>  $trebleRanks
     * @return array{rank: string, button: int, direction: string}|null
     */
    private function matchTreble(string $note, array $trebleRanks, string $preferredDirection): ?array
    {
        $targetMidi = $this->pitchToMidi($note);
        if ($targetMidi === null) {
            return null;
        }

        $directions = $preferredDirection === 'pull' ? ['pull', 'push'] : ['push', 'pull'];

        foreach ($trebleRanks as $rankKey => $rankSpec) {
            $shift = (int) ($rankSpec['semitone_shift'] ?? 0);

            foreach ($directions as $dir) {
                $buttons = $rankSpec[$dir] ?? [];
                if (! is_array($buttons)) {
                    continue;
                }

                foreach ($buttons as $index => $candidate) {
                    $candidateMidi = $this->pitchToMidi((string) $candidate);
                    if ($candidateMidi === null) {
                        continue;
                    }

                    if ($candidateMidi + $shift === $targetMidi) {
                        return [
                            'rank' => $rankKey,
                            'button' => (int) $index,
                            'direction' => $dir,
                        ];
                    }
                }
            }
        }

        return null;
    }

    /**
     * @param  array<string, array<string, mixed>>  $bassRanks
     * @return array{rank: string, button: int, direction: string}|null
     */
    private function matchBass(string $token, array $bassRanks, string $preferredDirection): ?array
    {
        $directions = $preferredDirection === 'pull' ? ['pull', 'push'] : ['push', 'pull'];

        foreach ($bassRanks as $rankKey => $rankSpec) {
            foreach ($directions as $dir) {
                $buttons = $rankSpec[$dir] ?? [];
                if (! is_array($buttons)) {
                    continue;
                }

                foreach ($buttons as $index => $candidate) {
                    if (trim((string) $candidate, "\"'") === $token) {
                        return [
                            'rank' => $rankKey,
                            'button' => (int) $index,
                            'direction' => $dir,
                        ];
                    }
                }
            }
        }

        return null;
    }

    private function pitchToMidi(string $note): ?int
    {
        if (! preg_match('/^([A-Ga-g][#b]?)(-?\d+)$/', trim($note), $m)) {
            return null;
        }

        $map = [
            'C' => 0, 'C#' => 1, 'Db' => 1,
            'D' => 2, 'D#' => 3, 'Eb' => 3,
            'E' => 4,
            'F' => 5, 'F#' => 6, 'Gb' => 6,
            'G' => 7, 'G#' => 8, 'Ab' => 8,
            'A' => 9, 'A#' => 10, 'Bb' => 10,
            'B' => 11,
        ];

        $pitch = strtoupper($m[1][0]) . substr($m[1], 1);

        return isset($map[$pitch]) ? ((int) $m[2] + 1) * 12 + $map[$pitch] : null;
    }
}
