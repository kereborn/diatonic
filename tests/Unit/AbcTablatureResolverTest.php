<?php

declare(strict_types=1);

use App\Support\AbcTablatureResolver;

function sampleTrebleTuning(): array
{
    return [
        'semitones' => [0, 0, 0],
        'ranks' => [
            'outer' => [
                'push' => ['C4', 'E4', 'F#4', 'G4', 'B4', 'D5'],
                'pull' => ['D4', 'F#4', 'A4', 'C5', 'E5', 'G5'],
            ],
            'inner' => [
                'push' => ['C#4', 'G#4', 'A4', 'C#5'],
                'pull' => ['E4', 'B4', 'D5', 'F#5'],
            ],
        ],
    ];
}

function sampleBassTuning(): array
{
    return [
        'ranks' => [
            'row1' => [
                'push' => ['Eb2', 'eb', 'C2', 'c', 'G2', 'g'],
                'pull' => ['Bb2', 'bb', 'G2', 'g', 'D3', 'd'],
            ],
            'row2' => [
                'push' => ['G2', 'g', 'D3', 'd', 'A3', 'a'],
                'pull' => ['D3', 'd', 'A3', 'a', 'E4', 'e'],
            ],
            'row3' => [
                'push' => ['C#2', 'c#', 'G#2', 'g#', 'D#3', 'd#'],
                'pull' => ['G#2', 'g#', 'D#3', 'd#', 'A#3', 'a#'],
            ],
        ],
    ];
}

test('resolves treble and bass events with rank, button, and bellows direction', function () {
    $events = [
        ['voice' => 'treble', 'beats' => 1.0, 'notes' => ['G4']],
        ['voice' => 'bass', 'beats' => 1.0, 'notes' => ['D7']],
    ];

    $resolved = AbcTablatureResolver::resolveEvents(
        events: $events,
        trebleTuning: sampleTrebleTuning(),
        bassTuning: sampleBassTuning(),
        rankSemitones: [0, 0, 0],
        voiceMode: 'both',
        preferredDirection: 'push',
    );

    expect($resolved)->toHaveCount(2)
        ->and($resolved[0]['notes'][0])->toMatchArray([
            'note' => 'G4',
            'rank' => 'outer',
            'button' => 3,
            'direction' => 'push',
            'mapped' => true,
        ])
        ->and($resolved[1]['notes'][0])->toMatchArray([
            'note' => 'D7',
            'rank' => null,
            'button' => null,
            'direction' => 'unmapped',
            'mapped' => false,
        ]);
});

test('applies per-rank semitone transposition when indexing treble ranks', function () {
    $events = [
        ['voice' => 'treble', 'beats' => 1.0, 'notes' => ['A3']],
    ];

    $resolved = AbcTablatureResolver::resolveEvents(
        events: $events,
        trebleTuning: sampleTrebleTuning(),
        bassTuning: sampleBassTuning(),
        rankSemitones: [2, 2, 2],
        voiceMode: 'treble',
    );

    expect($resolved)->toHaveCount(1)
        ->and($resolved[0]['notes'][0])->toMatchArray([
            'rank' => 'outer',
            'button' => 0,
            'direction' => 'push',
            'mapped' => true,
        ]);
});

test('filters events by voiceMode and marks out-of-range notes as unmapped', function () {
    $events = [
        ['voice' => 'treble', 'beats' => 1.0, 'notes' => ['C9']],
        ['voice' => 'bass', 'beats' => 1.0, 'notes' => ['G2']],
    ];

    $trebleOnly = AbcTablatureResolver::resolveEvents(
        events: $events,
        trebleTuning: sampleTrebleTuning(),
        bassTuning: sampleBassTuning(),
        voiceMode: 'treble',
        preferredDirection: 'pull',
    );

    expect($trebleOnly)->toHaveCount(1)
        ->and($trebleOnly[0]['notes'][0])->toMatchArray([
            'voice' => 'treble',
            'rank' => null,
            'button' => null,
            'direction' => 'unmapped',
            'mapped' => false,
        ]);

    $bassOnly = AbcTablatureResolver::resolveEvents(
        events: $events,
        trebleTuning: sampleTrebleTuning(),
        bassTuning: sampleBassTuning(),
        voiceMode: 'bass',
        preferredDirection: 'push',
    );

    expect($bassOnly)->toHaveCount(1)
        ->and($bassOnly[0]['voice'])->toBe('bass')
        ->and($bassOnly[0]['notes'][0]['mapped'])->toBeTrue();
});

test('converts pitch strings to midi numbers and rejects invalid labels', function () {
    expect(AbcTablatureResolver::noteToMidi('C4'))->toBe(60)
        ->and(AbcTablatureResolver::noteToMidi('F#4'))->toBe(66)
        ->and(AbcTablatureResolver::noteToMidi('Bb3'))->toBe(58)
        ->and(AbcTablatureResolver::noteToMidi('D7'))->toBe(98)
        ->and(AbcTablatureResolver::noteToMidi('G maj'))->toBeNull();
});
