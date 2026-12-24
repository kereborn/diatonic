<?php

use App\Support\AccordionLayout;

test('computeSlots builds rank capacities, active counts, and stagger offsets', function () {
    $slots = AccordionLayout::computeSlots([
        'capacities' => [10, 11, 10],
        'counts' => [8, 11, 5],
        'stagger' => [0.0, 0.5, 0.0],
    ]);

    expect($slots)->toHaveCount(3)
        ->and($slots[0])->toHaveCount(10)
        ->and(array_filter($slots[0], fn ($s) => $s['active']))->toHaveCount(8)
        ->and($slots[1][0]['offset'])->toBe(0.5)
        ->and(array_filter($slots[2], fn ($s) => $s['active']))->toHaveCount(5);
});

test('transposeSemitone handles sharps, flats, octave rollovers, and negative shifts', function () {
    expect(AccordionLayout::transposeSemitone('C4', 0))->toBe('C4')
        ->and(AccordionLayout::transposeSemitone('C4', 12))->toBe('C5')
        ->and(AccordionLayout::transposeSemitone('C4', -1))->toBe('B3')
        ->and(AccordionLayout::transposeSemitone('Bb3', 2))->toBe('C4')
        ->and(AccordionLayout::transposeSemitone('G3', 7))->toBe('D4');
});

test('computeSlots handles empty and partial topology definitions', function () {
    expect(AccordionLayout::computeSlots([]))->toBe([]);

    $slots = AccordionLayout::computeSlots([
        'capacities' => [4, 3],
        'counts' => [2],
    ]);

    expect($slots[0])->toHaveCount(4)
        ->and(array_filter($slots[0], fn ($s) => $s['active']))->toHaveCount(2)
        ->and($slots[0][0]['offset'])->toBe(0.0)
        ->and($slots[1])->toHaveCount(3)
        ->and(array_filter($slots[1], fn ($s) => $s['active']))->toHaveCount(3);
});

test('transposeSemitone returns input on invalid or zero-shift values', function () {
    expect(AccordionLayout::transposeSemitone('invalid', 5))->toBe('invalid')
        ->and(AccordionLayout::transposeSemitone('C4', 0))->toBe('C4')
        ->and(AccordionLayout::transposeSemitone('C-1', -1))->toBe('B-2');
});
