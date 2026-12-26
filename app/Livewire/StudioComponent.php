<?php

declare(strict_types=1);

namespace App\Livewire;

use App\Services\Studio\AbcTablatureCompiler;
use App\Services\Studio\TuningPitchMapBuilder;
use Livewire\Component;

class StudioComponent extends Component
{
    public string $abc = '';
    public string $tuning = 'GC#';
    public string $bellowsDirection = 'push';
    public int $bpm = 120;

    /** @var array<int, array<string, mixed>> */
    public array $events = [];

    /** @var array<int, array<string, mixed>> */
    public array $tablature = [];

    public function mount(AbcTablatureCompiler $compiler, TuningPitchMapBuilder $mapBuilder): void
    {
        $this->recompile($compiler, $mapBuilder, dispatch: false);
    }

    public function updated(string $property, mixed $value): void
    {
        if (!in_array($property, ['abc', 'tuning', 'bellowsDirection'], true)) {
            return;
        }

        $this->recompile(
            app(AbcTablatureCompiler::class),
            app(TuningPitchMapBuilder::class),
            dispatch: true,
        );
    }

    public function recompile(
        AbcTablatureCompiler $compiler,
        TuningPitchMapBuilder $mapBuilder,
        bool $dispatch = true,
    ): void {
        $trebleRows = $this->trebleRowsForTuning($this->tuning);
        $bassRows = $this->bassRowsForTuning($this->tuning);

        $pitchMap = array_merge(
            $mapBuilder->fromRows($trebleRows, 'treble'),
            $mapBuilder->fromRows($bassRows, 'bass'),
        );

        $compiled = $compiler->compile($this->abc, $pitchMap, $this->bellowsDirection);
        $this->events = $compiled['events'];
        $this->tablature = $compiled['tablature'];

        if ($dispatch) {
            $this->dispatch('studio-sync', payload: [
                'abc' => $this->abc,
                'events' => $this->events,
                'bpm' => $this->bpm,
            ]);
        }
    }

    public function render()
    {
        return view('livewire.studio-component');
    }

    /** @return array<int, array<string, mixed>> */
    private function trebleRowsForTuning(string $tuning): array
    {
        return config("accordion.tunings.{$tuning}.treble", []);
    }

    /** @return array<int, array<string, mixed>> */
    private function bassRowsForTuning(string $tuning): array
    {
        return config("accordion.tunings.{$tuning}.bass", []);
    }
}
