<?php

declare(strict_types=1);

namespace App\Livewire;

use Illuminate\Contracts\View\View;
use Livewire\Component;

class TopologyEditor extends Component
{
    public string $trebleTopologyKey = 'three-rows-12-11-10';
    public string $trebleTuningKey = 'gc_sharp_mp_KoenDaamen';
    public string $bassTopologyKey = 'standard_18_3row';
    public string $bassTuningKey = 'gc#_18_bass_MP_KoenDaamen';
    public string $bellowsDirection = 'push';

    /** @var array<string, mixed> */
    public array $trebleTopology = [];

    /** @var array<string, mixed> */
    public array $trebleTuning = [];

    /** @var array<string, mixed> */
    public array $bassTopology = [];

    /** @var array<string, mixed> */
    public array $bassTuning = [];

    public function mount(): void
    {
        $this->syncPresets();
    }

    public function updatedTrebleTopologyKey(): void
    {
        $this->syncPresets();
    }

    public function updatedTrebleTuningKey(): void
    {
        $this->syncPresets();
    }

    public function updatedBassTopologyKey(): void
    {
        $this->syncPresets();
    }

    public function updatedBassTuningKey(): void
    {
        $this->syncPresets();
    }

    public function render(): View
    {
        $catalog = $this->catalog();

        return view('livewire.topology-editor', [
            'trebleTopologies' => $catalog['treble_topologies'],
            'trebleTunings' => $catalog['treble_tunings'],
            'bassTopologies' => $catalog['bass_topologies'],
            'bassTunings' => $catalog['bass_tunings'],
        ]);
    }

    private function syncPresets(): void
    {
        $catalog = $this->catalog();

        $this->trebleTopology = $catalog['treble_topologies'][$this->trebleTopologyKey] ?? [];
        $this->trebleTuning = $catalog['treble_tunings'][$this->trebleTuningKey] ?? [];
        $this->bassTopology = $catalog['bass_topologies'][$this->bassTopologyKey] ?? [];
        $this->bassTuning = $catalog['bass_tunings'][$this->bassTuningKey] ?? [];
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private function catalog(): array
    {
        $sources = [
            [
                'treble_topologies' => config('diatonic.treble_topologies', []),
                'treble_tunings' => config('diatonic.treble_tunings', []),
                'bass_topologies' => config('diatonic.bass_topologies', []),
                'bass_tunings' => config('diatonic.bass_tunings', []),
            ],
            [
                'treble_topologies' => config('accordion.treble_topologies', []),
                'treble_tunings' => config('accordion.treble_tunings', []),
                'bass_topologies' => config('accordion.bass_topologies', []),
                'bass_tunings' => config('accordion.bass_tunings', []),
            ],
        ];

        foreach ($sources as $candidate) {
            if (
                $candidate['treble_topologies'] !== []
                || $candidate['treble_tunings'] !== []
                || $candidate['bass_topologies'] !== []
                || $candidate['bass_tunings'] !== []
            ) {
                return $candidate;
            }
        }

        return $sources[0];
    }
}
