<?php

use App\Livewire\SongStudio;
use App\Livewire\TopologyEditor;
use Livewire\Livewire;

test('topologies and studio routes return 200 without team middleware', function () {
    $this->get('/topologies')->assertOk();
    $this->get('/studio')->assertOk();
});

test('topology editor updates bellows direction and tuning state', function () {
    Livewire::test(TopologyEditor::class)
        ->set('bellowsDirection', 'pull')
        ->assertSet('bellowsDirection', 'pull')
        ->assertSee('Pull (Open)');
});

test('song studio records, undoes, and clears sequence steps', function () {
    Livewire::test(SongStudio::class)
        ->call('appendNote', 'G')
        ->call('appendNote', 'D7')
        ->assertSet('sequence', ['G', 'D7'])
        ->call('undo')
        ->assertSet('sequence', ['G'])
        ->call('clearSequence')
        ->assertSet('sequence', []);
});
test('song studio exports and imports sequence json with scalar filtering', function () {
    Livewire::test(SongStudio::class)
        ->set('sequence', ['G', 'D7'])
        ->call('exportSequence')
        ->assertSet('sequenceJson', '["G","D7"]')
        ->set('sequenceJson', '["C",42,{"bad":true},null,"G7"]')
        ->call('importSequence')
        ->assertHasNoErrors()
        ->assertSet('sequence', ['C', '42', 'G7']);
});

test('song studio rejects invalid json on import', function () {
    Livewire::test(SongStudio::class)
        ->set('sequenceJson', '{not-json')
        ->call('importSequence')
        ->assertHasErrors(['sequenceJson']);
});

test('topology editor switches expanded treble and bass configurations', function () {
    Livewire::test(TopologyEditor::class)
        ->set('trebleTopologyKey', 'gc_sharp_mp_12_11_10')
        ->set('trebleTuningKey', 'gc_sharp_mp')
        ->assertSet('trebleTopologyKey', 'gc_sharp_mp_12_11_10')
        ->assertSet('trebleTuningKey', 'gc_sharp_mp')
        ->assertSee('G3')
        ->assertSee('G#3');
});


test('song studio handles new abc, file import validation, and voice filtering', function () {
    Livewire::test(SongStudio::class)
        ->call('loadAbcFile', '   ')
        ->assertHasErrors(['abcSource'])
        ->call('loadAbcFile', "X:2\nT:Test\nM:4/4\nL:1/4\nK:G\nG A B c\n")
        ->assertHasNoErrors()
        ->assertSet('abcSource', "X:2\nT:Test\nM:4/4\nL:1/4\nK:G\nG A B c")
        ->set('voiceMode', 'treble')
        ->assertSet('voiceMode', 'treble')
        ->call('newAbc', 'D')
        ->assertSee('K:D');
});
