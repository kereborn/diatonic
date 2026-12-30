<?php

namespace App\Livewire;

use Illuminate\Contracts\View\View;

class Chords extends Studio
{
    public string $mode = 'chords';
    public string $abc = '';

    public function mount(): void
    {
        if (method_exists(Studio::class, 'mount')) {
            parent::mount();
        }

        if ($this->abc === '') {
            $this->abc = "X:1\nT:C Chord Arpeggios\nM:4/4\nL:1/8\nK:C\n\"C\" C E G c G E C E |\n";
        }
    }

    public function render(): View
    {
        $view = parent::render();
        $data = method_exists($view, 'getData') ? $view->getData() : [];

        $source = $data['studio'] ?? $data['workspace'] ?? $data;
        $defaultAbc = "X:1\nT:C Chord Arpeggios\nM:4/4\nL:1/8\nK:C\n\"C\" C E G c G E C E |\n";

        $this->abc = $this->abc !== ''
            ? $this->abc
            : ($data['abc'] ?? (is_array($source) ? ($source['abc'] ?? $defaultAbc) : $defaultAbc));

        return view('livewire.chords', array_merge($data, [
            'mode' => 'chords',
            'abc' => $this->abc,
            'events' => $data['events'] ?? (is_array($source) ? ($source['events'] ?? []) : []),
            'bpm' => $data['bpm'] ?? (is_array($source) ? ($source['bpm'] ?? 120) : 120),
            'bellowsDirection' => $data['bellowsDirection'] ?? (is_array($source) ? ($source['bellowsDirection'] ?? 'pull') : 'pull'),
            'buttonRowMap' => $data['buttonRowMap'] ?? (is_array($source) ? ($source['buttonRowMap'] ?? []) : []),
            'pullButtonRowMap' => $data['pullButtonRowMap'] ?? (is_array($source) ? ($source['pullButtonRowMap'] ?? []) : []),
        ]));
    }
}
