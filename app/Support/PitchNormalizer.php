<?php

declare(strict_types=1);

namespace App\Support;

final class PitchNormalizer
{
    private const SEMITONES = [
        'C' => 0,
        'D' => 2,
        'E' => 4,
        'F' => 5,
        'G' => 7,
        'A' => 9,
        'B' => 11,
    ];

    private const MIDI_NAMES = [
        'C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B',
    ];

    private const ENHARMONIC_TOKENS = [
        'Db' => 'C#',
        'Eb' => 'D#',
        'Gb' => 'F#',
        'Ab' => 'G#',
        'Bb' => 'A#',
        'db' => 'c#',
        'eb' => 'd#',
        'gb' => 'f#',
        'ab' => 'g#',
        'bb' => 'a#',
    ];

    public static function isQuotedChord(string $label): bool
    {
        $trimmed = trim($label);

        return (str_starts_with($trimmed, '"') && str_ends_with($trimmed, '"'))
            || (str_starts_with($trimmed, "'") && str_ends_with($trimmed, "'"));
    }

    public static function stripQuotes(string $label): string
    {
        $trimmed = trim($label);
        if (self::isQuotedChord($trimmed)) {
            return trim(substr($trimmed, 1, -1));
        }

        return $trimmed;
    }

    /**
     * @return array{root: string, quality: string}|null
     */
    public static function parseChordToken(string $label): ?array
    {
        $unquoted = self::stripQuotes($label);
        if ($unquoted === '' || $unquoted === '—') {
            return null;
        }

        if (! preg_match('/^([A-Ga-g][#b]?)(maj7|m7|dim7|aug|sus[24]|7|m|maj|dim|min)?$/', $unquoted, $matches)) {
            return null;
        }

        $quality = $matches[2] ?? '';
        $root = strtoupper(substr($matches[1], 0, 1)) . substr($matches[1], 1);
        $root = strtr($root, self::ENHARMONIC_TOKENS);

        return [
            'root' => $root,
            'quality' => $quality === '' ? 'maj' : $quality,
        ];
    }

    public static function isChordLabel(string $label, string $voice = 'bass', bool $isChordEvent = false): bool
    {
        if (self::isQuotedChord($label)) {
            return self::parseChordToken($label) !== null;
        }

        $trimmed = trim($label);
        if (preg_match('/^[A-Ga-g][#b]?(?:maj7|m7|dim7|aug|sus[24]|dim|min)$/', $trimmed) === 1) {
            return true;
        }

        if ($isChordEvent || strtolower($voice) === 'bass') {
            return preg_match('/^[A-Ga-g][#b]?7$/', $trimmed) === 1
                || (self::noteToMidi($trimmed) === null && self::parseChordToken($trimmed) !== null);
        }

        return false;
    }

    public static function noteToMidi(string $label): ?int
    {
        if (self::isQuotedChord($label)) {
            return null;
        }

        $trimmed = trim($label);
        if ($trimmed === '' || $trimmed === '—') {
            return null;
        }

        if (! preg_match('/^([A-Ga-g])([#b]?)(-?\d+)$/', $trimmed, $matches)) {
            return null;
        }

        $letter = strtoupper($matches[1]);
        $accidental = $matches[2];
        $octave = (int) $matches[3];

        $pitch = self::SEMITONES[$letter] ?? null;
        if ($pitch === null) {
            return null;
        }

        if ($accidental === '#') {
            $pitch++;
        } elseif ($accidental === 'b') {
            $pitch--;
        }

        return ($octave + 1) * 12 + $pitch;
    }

    public static function midiToNote(int $midi): string
    {
        $octave = intdiv($midi, 12) - 1;
        $pitch = $midi % 12;

        if ($pitch < 0) {
            $pitch += 12;
            $octave--;
        }

        return self::MIDI_NAMES[$pitch] . $octave;
    }

    public static function normalizeToken(string $token): string
    {
        $unquoted = self::stripQuotes($token);
        if ($unquoted === '' || $unquoted === '—') {
            return $unquoted;
        }

        $withoutOctave = preg_replace('/(-?\d+)$/', '', $unquoted) ?? $unquoted;

        return strtoupper(strtr($withoutOctave, self::ENHARMONIC_TOKENS));
    }

    public static function pitchClass(string $label): ?int
    {
        $midi = self::noteToMidi($label);
        if ($midi !== null) {
            $mod = $midi % 12;

            return $mod < 0 ? $mod + 12 : $mod;
        }

        $chord = self::parseChordToken($label);
        $target = $chord['root'] ?? $label;
        $normalized = self::normalizeToken($target);

        if (! preg_match('/^([A-G])([#b]?)$/', $normalized, $matches)) {
            return null;
        }

        $pitch = self::SEMITONES[$matches[1]] ?? null;
        if ($pitch === null) {
            return null;
        }

        if ($matches[2] === '#') {
            $pitch++;
        } elseif ($matches[2] === 'b') {
            $pitch--;
        }

        $mod = $pitch % 12;

        return $mod < 0 ? $mod + 12 : $mod;
    }
}
