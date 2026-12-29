<?php

declare(strict_types=1);

namespace App\Support;

final class AbcTupletResolver
{
    private int $remaining = 0;
    private float $multiplier = 1.0;

    /**
     * Parses `(p`, `(p:q`, `(p:q:r` at $offset; returns consumed byte length or 0.
     */
    public function consumeHeader(string $abc, int $offset, int $meterNum = 3, int $meterDen = 4): int
    {
        if (!preg_match('/\G\((\d+)(?::(\d+)(?::(\d+))?)?/', substr($abc, $offset), $m)) {
            return 0;
        }

        $p = max(1, (int) $m[1]);
        $q = isset($m[2]) && $m[2] !== ''
            ? max(1, (int) $m[2])
            : $this->defaultQ($p, $meterNum, $meterDen);
        $r = isset($m[3]) && $m[3] !== '' ? max(1, (int) $m[3]) : $p;

        $this->remaining = $r;
        $this->multiplier = $q / $p;

        return strlen($m[0]);
    }

    /**
     * Scales a note's duration in unit-length steps (e.g. L:1/8 -> e2 has baseUnits = 2.0).
     */
    public function applyToUnits(float $baseUnits): float
    {
        if ($this->remaining <= 0) {
            return $baseUnits;
        }

        $this->remaining--;
        $scaled = $baseUnits * $this->multiplier;

        if ($this->remaining === 0) {
            $this->multiplier = 1.0;
        }

        return $scaled;
    }

    /**
     * Converts unit-length steps (where 1.0 = L header, e.g. 1/8) to quarter-note beats.
     */
    public function unitsToQuarterBeats(float $units, int $unitDen = 8): float
    {
        return $units * (4.0 / max(1, $unitDen));
    }

    public function activeMultiplier(): ?float
    {
        return $this->remaining > 0 ? $this->multiplier : null;
    }

    private function defaultQ(int $p, int $meterNum, int $meterDen): int
    {
        // Compound meters (6/8, 9/8, 12/8): duplets = 3, triplets = 2; simple meters (3/4, 2/4, 4/4): triplets = 2.
        $isCompound = ($meterDen === 8) && ($meterNum % 3 === 0) && ($meterNum >= 6);

        if ($p === 3) {
            return $isCompound ? 2 : 2;
        }

        return match ($p) {
            2 => $isCompound ? 3 : 3,
            4 => 3,
            6 => 2,
            default => 2,
        };
    }
}
