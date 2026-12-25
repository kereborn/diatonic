<?php

$trebleTopologies = [
    'one-row' => [
        'label' => 'one row',
        'ranks' => [
            'row1' => ['count' => 11, 'stagger' => 0],
            'row2' => ['count' => 0,  'stagger' => 0],
            'row3' => ['count' => 0,  'stagger' => 0],
            'row4' => ['count' => 0,  'stagger' => 0],
        ],
    ],
    'two-row-11-10' => [
        'label' => 'two rows',
        'ranks' => [
            'row1' => ['count' => 11, 'stagger' => 0],
            'row2' => ['count' => 10, 'stagger' => 0.5],
            'row3' => ['count' => 0,  'stagger' => 0],
            'row4' => ['count' => 0,  'stagger' => 0],
        ],
    ],
    'three-rows-12-11-10' => [
        'label' => 'three rows',
        'ranks' => [
            'row1' => ['count' => 12, 'stagger' => 0],
            'row2' => ['count' => 11, 'stagger' => 0.5],
            'row3' => ['count' => 10, 'stagger' => 1],
            'row4' => ['count' => 0,  'stagger' => 0],
        ],
    ],
    'four-rows-11-12-11-10' => [
        'label' => 'four rows',
        'ranks' => [
            'row1' => ['count' => 11, 'stagger' => 0.5],
            'row2' => ['count' => 12, 'stagger' => 0],
            'row3' => ['count' => 11, 'stagger' => 0.5],
            'row4' => ['count' => 10, 'stagger' => 1],
        ],
    ],
];

$trebleTunings = [
    'gc' => [
        'label' => 'G / C (2-Row, 21-Button)',
        'semitones' => [0, 0, 0, 0],
        'ranks' => [
            'row1' => [
                'push' => ['G3', 'B3', 'D4', 'G4', 'B4', 'D5', 'G5', 'B5', 'D6', 'G6'],
                'pull' => ['A3', 'C4', 'F#4', 'A4', 'C5', 'E5', 'F#5', 'A5', 'C6', 'E6'],
            ],
            'row2' => [
                'push' => ['C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'],
                'pull' => ['D4', 'F4', 'B4', 'D5', 'F5', 'A5', 'B5', 'D6', 'F6', 'A6'],
            ],
            'row3' => ['push' => [], 'pull' => []],
            'row4' => ['push' => [], 'pull' => []],
        ],
    ],
    'ad' => [
        'label' => 'A / D (2-Row, 21-Button)',
        'semitones' => [0, 0, 0, 0],
        'ranks' => [
            'row1' => [
                'push' => ['A3', 'C#4', 'E4', 'A4', 'C#5', 'E5', 'A5', 'C#6', 'E6', 'A6'],
                'pull' => ['B3', 'D4', 'G#4', 'B4', 'D5', 'F#5', 'G#5', 'B5', 'D6', 'F#6'],
            ],
            'row2' => [
                'push' => ['D4', 'F#4', 'A4', 'D5', 'F#5', 'A5', 'D6', 'F#6', 'A6', 'D7'],
                'pull' => ['E4', 'G4', 'C#5', 'E5', 'G5', 'B5', 'C#6', 'E6', 'G6', 'B6'],
            ],
            'row3' => ['push' => [], 'pull' => []],
            'row4' => ['push' => [], 'pull' => []],
        ],
    ],
    'gc_sharp_mp_KoenDaamen' => [
        'label' => 'G / C# Milleret & Pignol (3-Row Template)',
        'semitones' => [0, 0, 0, 0],
        'ranks' => [
            'row1' => [
                'push' => ['F3', 'D3', 'G3', 'B3', 'D4', 'G4', 'B4', 'D5', 'G5', 'B5', 'D6', 'G6'],
                'pull' => ['G3', 'F#3', 'A3', 'C4', 'E4', 'F#4', 'A4', 'C5', 'E5', 'F#5', 'A5', 'C6'],
            ],
            'row2' => [
                'push' => ['Bb3', 'A3', 'C4', 'E4', 'A4', 'C5', 'E5', 'A5', 'C6', 'E6', 'A6'],
                'pull' => ['G#3', 'B3', 'D4', 'F4', 'G#4', 'B4', 'D5', 'F5', 'G#5', 'B5', 'D6'],
            ],
            'row3' => [
                'push' => ['F#3', 'Eb4', 'F4', 'F#4', 'Eb5', 'F5', 'F#5', 'Eb6', 'F6', 'F#6'],
                'pull' => ['C#4', 'Eb4', 'G4', 'Bb4', 'C#5', 'Eb5', 'G5', 'Bb5', 'C#6', 'Eb6'],
            ],
            'row4' => ['push' => [], 'pull' => []],
        ],
    ],
];

$bassTopologies = [
    'standard_8_2row' => [
        'label' => '8-Bass (2-Row)',
        'ranks' => [
            'row1' => ['count' => 4, 'stagger' => 0],
            'row2' => ['count' => 4, 'stagger' => 0.5],
            'row3' => ['count' => 0, 'stagger' => 0],
            'row4' => ['count' => 0, 'stagger' => 0],
        ],
    ],
    'standard_12_2row' => [
        'label' => '12-Bass (2-Row)',
        'ranks' => [
            'row1' => ['count' => 6, 'stagger' => 0],
            'row2' => ['count' => 6, 'stagger' => 0.5],
            'row3' => ['count' => 0, 'stagger' => 0],
            'row4' => ['count' => 0, 'stagger' => 0],
        ],
    ],
    'standard_12_3row' => [
        'label' => '12-Bass (3-Row)',
        'ranks' => [
            'row1' => ['count' => 4, 'stagger' => 0],
            'row2' => ['count' => 4, 'stagger' => 0.5],
            'row3' => ['count' => 4, 'stagger' => 1.0],
            'row4' => ['count' => 0, 'stagger' => 0],
        ],
    ],
    'standard_18_3row' => [
        'label' => '18-Bass (3-Row)',
        'ranks' => [
            'row1' => ['count' => 6, 'stagger' => 0],
            'row2' => ['count' => 6, 'stagger' => 0.5],
            'row3' => ['count' => 6, 'stagger' => 1.0],
            'row4' => ['count' => 0, 'stagger' => 0],
        ],
    ],
    'extended_18_4row' => [
        'label' => '18-Bass (4-Row)',
        'ranks' => [
            'row1' => ['count' => 6, 'stagger' => 0],
            'row2' => ['count' => 6, 'stagger' => 0.5],
            'row3' => ['count' => 6, 'stagger' => 1.0],
            'row4' => ['count' => 6, 'stagger' => 1.5],
        ],
    ],
];

$bassTunings = [
    'gc_8_bass' => [
        'label' => 'GCF',
        'semitones' => [0, 0, 0, 0],
        'ranks' => [
            'row1' => [
                'push' => ['C2', 'C3', 'G2', 'G3'],
                'pull' => ['G2', 'G3', 'D2', 'D3'],
            ],
            'row2' => [
                'push' => ['F', 'Fm', 'E', 'Em'],
                'pull' => ['F', 'Fm', 'A', 'Am'],
            ],
            'row3' => ['push' => [], 'pull' => []],
            'row4' => ['push' => [], 'pull' => []],
        ],
    ],
    'gc#_18_bass_MP_KoenDaamen' => [
        'label' => 'GC#',
        'semitones' => [0, 0, 0, 0],
        'ranks' => [
            'row1' => [
                'push' => ['Eb2', 'Eb3', 'C2', 'C3', 'G2', 'G3'],
                'pull' => ['Bb2', 'Bb3', 'G2', 'G3', 'D2', 'D3'],
            ],
            'row2' => [
                'push' => ['G#2', 'G#3', 'F2', 'F3', 'E2', 'Em'],
                'pull' => ['B2', 'B3', 'F2', 'F3', 'A2', 'Am'],
            ],
            'row3' => [
                'push' => ['Bb2', 'B2', 'D2', 'F#2', 'C#2', 'A2'],
                'pull' => ['Eb2', 'G#2', 'C2', 'F#2', 'C#2', 'E2'],
            ],
            'row4' => ['push' => [], 'pull' => []],
        ],
    ],
    'ad_8_bass' => [
        'label' => 'ADG',
        'semitones' => [0, 0, 0, 0],
        'ranks' => [
            'row1' => [
                'push' => ['A2', 'D2', 'E2', 'F#2'],
                'pull' => ['E2', 'A2', 'B2', 'C#3'],
            ],
            'row2' => [
                'push' => ['A', 'D', 'E', 'F#m'],
                'pull' => ['E', 'A', 'Bm', 'F#7'],
            ],
            'row3' => ['push' => [], 'pull' => []],
            'row4' => ['push' => [], 'pull' => []],
        ],
    ],
];

return [
    'treble_topologies' => $trebleTopologies,
    'treble_tunings' => $trebleTunings,
    'bass_topologies' => $bassTopologies,
    'bass_tunings' => $bassTunings,
    'topologies' => [
        'treble' => $trebleTopologies,
        'bass' => $bassTopologies,
    ],
    'tunings' => [
        'treble' => $trebleTunings,
        'bass' => $bassTunings,
    ],
];
