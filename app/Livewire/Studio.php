<?php

namespace App\Livewire;

use App\Services\Studio\AbcTablatureCompiler;
use App\Services\Studio\BankHydrator;
use App\Services\Studio\DiatonicTopologyResolver;
use App\Services\Studio\TuningPitchMapBuilder;
use Illuminate\Contracts\View\View;
use Livewire\Attributes\Layout;
use Livewire\Component;
use Illuminate\Support\Facades\Session;

#[Layout('components.layouts.app')]
class Studio extends Component
{
    public string $topology = '';
    public string $tuning = '';
    public string $bellowsDirection = '';
    public string $voiceMode = '';
    public string $labelMode = '';
    public int $bpm = 110;
    public bool $mirrorBassY = true;
    public string $abcSource = '';

    public array $topologyMeta = [
        'rows' => ['row1', 'row2'],
        'hex' => false,
        'counts' => [],
        'stagger' => [],
        'bass_layout' => '2x4',
        'bass_cols' => 2,
        'bass_rows' => 4,
        'bass_shape' => 'square',
    ];

    public array $trebleRows = [];
    public array $bassKeys = [];
    public array $tablatureEvents = [];

    /** @var array<string, string> */
    public array $tabButtonRowMap = [];

    /** @var array<string, string> */
    public array $tabPullButtonRowMap = [];

    public function mount(): void
    {
        $defaults = config('diatonic.defaults', []);

        $this->topology = (string) ($defaults['topology'] ?? config('diatonic.default_topology', '2-row'));
        $this->tuning = (string) ($defaults['tuning'] ?? config('diatonic.default_tuning', 'GC'));
        $this->bellowsDirection = (string) ($defaults['bellows_direction'] ?? 'push');
        $this->voiceMode = (string) ($defaults['voice_mode'] ?? 'both');
        $this->labelMode = (string) ($defaults['label_mode'] ?? 'note');
        $this->bpm = (int) ($defaults['bpm'] ?? 110);
        $this->mirrorBassY = (bool) ($defaults['mirror_bass_y'] ?? true);
        $this->abcSource = (string) config(
            'diatonic.default_abc',
            "X:1\nT:Untitled\nM:4/4\nL:1/4\nK:C\nz4|",
        );

        $this->rebuildWorkspaceState();
    }

    public function updatedAbcSource(): void
    {
        $this->validateOnly('abcSource', [
            'abcSource' => ['required', 'string', 'max:20000'],
        ]);

        $this->parseAbc();
    }

    public function updatedTuning(): void
    {
        $this->rebuildWorkspaceState();
    }

    public function updatedTopology(): void
    {
        $this->rebuildWorkspaceState(preserveTopology: true);
    }

    public function updatedLabelMode(): void
    {
        $this->refreshBanksAndAbc();
    }

    public function updatedMirrorBassY(): void
    {
        $this->refreshBanksAndAbc();
    }

    public function updatedBellowsDirection(): void
    {
        $this->parseAbc();
    }

    public function updatedVoiceMode(): void
    {
        $this->parseAbc();
    }

    public function newAbc(): void
    {
        $this->abcSource = "X:1\nT:Untitled\nM:4/4\nL:1/4\nK:C\nz4|";
        $this->parseAbc();
    }

    protected function refreshBanksAndAbc(?array $tuningConfig = null, ?BankHydrator $hydrator = null): void
    {
        $hydrator ??= app(BankHydrator::class);
        $this->buildBanks($tuningConfig, $hydrator);
        $this->rebuildTabButtonRowMap($hydrator);
        $this->parseAbc();
    }

    protected function rebuildWorkspaceState(bool $preserveTopology = false): void
    {
        $tuningConfig = $this->currentTuningConfig();
        $hydrator = app(BankHydrator::class);
        $resolver = app(DiatonicTopologyResolver::class);

        $trebleMap = is_array($tuningConfig['treble'] ?? null) ? $tuningConfig['treble'] : [];
        $bassMap = is_array($tuningConfig['bass'] ?? null) ? $tuningConfig['bass'] : [];

        $resolved = $resolver->resolve(
            tuning: $this->tuning,
            currentTopology: $this->topology,
            preserveTopology: $preserveTopology,
            detectedTrebleRows: $hydrator->detectRows($trebleMap),
            tuningConfig: $tuningConfig,
            bassSlotCount: count($hydrator->groupSlotPairs($bassMap)),
        );

        $this->topology = $resolved['topology'];
        $this->topologyMeta = $resolved['meta'];

        $this->refreshBanksAndAbc($tuningConfig, $hydrator);
    }

    protected function buildBanks(?array $tuningConfig = null, ?BankHydrator $hydrator = null): void
    {
        $tuningConfig ??= $this->currentTuningConfig();
        $hydrator ??= app(BankHydrator::class);

        $banks = $hydrator->hydrateBanks(
            tuningConfig: $tuningConfig,
            topologyMeta: $this->topologyMeta,
            labelMode: $this->labelMode,
            mirrorBassY: $this->mirrorBassY,
        );

        $this->trebleRows = $banks['trebleRows'];
        $this->bassKeys = $banks['bassKeys'];
    }

    protected function rebuildTabButtonRowMap(?BankHydrator $hydrator = null): void
    {
        $hydrator ??= app(BankHydrator::class);
        $rows = $this->trebleRows ?? [];

        $this->tabButtonRowMap = $hydrator->buildTabButtonRowMap($rows, 'push');
        $this->tabPullButtonRowMap = $hydrator->buildTabButtonRowMap($rows, 'pull');
    }

    protected function parseAbc(): void
    {
        $compiler = app(AbcTablatureCompiler::class);
        $mapBuilder = app(TuningPitchMapBuilder::class);

        $pitchMap = array_merge(
            $mapBuilder->fromRows($this->trebleRows ?? [], 'treble'),
            $mapBuilder->fromRows($this->bassKeys ?? [], 'bass'),
        );

        $compiled = $compiler->compile(
            $this->abcSource,
            $pitchMap,
            $this->bellowsDirection ?: 'push',
        );

        $this->tablatureEvents = $compiled['events'];
    }

    /**
     * @return array<string, mixed>
     */
    protected function currentTuningConfig(): array
    {
        return config("diatonic.tunings.{$this->tuning}", config('diatonic.tunings.GC', []));
    }

    public function render(): View
    {
        $tuningKeys = array_keys(config('diatonic.tunings', []));
        $tunings = array_combine($tuningKeys, $tuningKeys) ?: [];

        return view('livewire.studio.workspace', [
            'tunings' => $tunings,
        ]);
    }

    public function saveConfig(array $settings): void
    {
        $current = Session::get('studio.config', []);

        $next = array_merge(is_array($current) ? $current : [], array_filter([
            'theme' => isset($settings['theme']) && in_array($settings['theme'], ['system', 'light', 'dark'], true)
                ? $settings['theme']
                : null,
            'rowStyle' => isset($settings['rowStyle']) && in_array($settings['rowStyle'], ['primes', 'superscript', 'chevrons', 'bars', 'dots'], true)
                ? $settings['rowStyle']
                : null,
            'keyOrientation' => isset($settings['keyOrientation']) && in_array($settings['keyOrientation'], ['horizontal', 'vertical'], true)
                ? $settings['keyOrientation']
                : null,
            'tuning' => isset($settings['tuning']) && is_string($settings['tuning']) && $settings['tuning'] !== ''
                ? $settings['tuning']
                : null,
        ], static fn ($value) => $value !== null));

        Session::put('studio.config', $next);
    }

    protected function studioConfig(): array
    {
        $saved = Session::get('studio.config', []);

        return is_array($saved) ? $saved : [];
    }
}
