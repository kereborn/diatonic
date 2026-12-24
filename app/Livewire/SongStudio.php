<?php

namespace App\Livewire;

use App\Support\AbcTablatureResolver;
use App\Support\AccordionLayout;
use Illuminate\Contracts\View\View;
use Livewire\Attributes\Layout;
use Livewire\Component;

#[Layout('layouts.app')]
class SongStudio extends Component
{
    public string $trebleTopologyKey = 'gc_sharp_mp_12_11_10';
    public string $trebleTuningKey = 'gc_sharp_mp';

    public string $bassTopologyKey = 'standard_8';
    public string $bassTuningKey = 'gc_8';
    public string $bellowsDirection = 'push';
    public string $voiceMode = 'both';
    public int $bpm = 110;

    /** @var array<int, string> */
    public array $sequence = [];

    public string $sequenceJson = '[]';

    public string $abcSource = <<<'ABC'
X:1
T:G/C Polka Sketch
M:2/4
L:1/8
Q:1/4=110
K:G
V:1 treble
G2 B2 | d2 B2 | c2 e2 | d4 |
V:2 bass
"G"G, z "D7"D, z | "G"G, z "G"G, z |
ABC;

    public function mount(): void
    {
        $this->normalizeConfigKeys();
    }

    public function updated(string $property): void
    {
        if (in_array($property, [
            'trebleTopologyKey',
            'bassTopologyKey',
            'trebleTuningKey',
            'bassTuningKey',
        ], true)) {
            $this->normalizeConfigKeys();
        }

        if ($property === 'bellowsDirection' && ! in_array($this->bellowsDirection, ['push', 'pull'], true)) {
            $this->bellowsDirection = 'push';
        }

        if ($property === 'voiceMode' && ! in_array($this->voiceMode, ['both', 'treble', 'bass'], true)) {
            $this->voiceMode = 'both';
        }

        if ($property === 'bpm') {
            $this->bpm = max(40, min(240, $this->bpm));
        }
    }

    public function appendNote(string $label): void
    {
        $trimmed = trim($label);
        if ($trimmed === '') {
            return;
        }

        $this->sequence[] = $trimmed;
    }

    public function undo(): void
    {
        array_pop($this->sequence);
    }

    public function clearSequence(): void
    {
        $this->sequence = [];
    }

    public function exportSequence(): void
    {
        $this->sequenceJson = json_encode($this->sequence, JSON_THROW_ON_ERROR);
    }

    public function importSequence(): void
    {
        $decoded = json_decode($this->sequenceJson, true);

        if (json_last_error() !== JSON_ERROR_NONE || ! is_array($decoded) || ! array_is_list($decoded)) {
            $this->addError('sequenceJson', 'Sequence must be a JSON array of step labels.');

            return;
        }

        if (count($decoded) > 256) {
            $this->addError('sequenceJson', 'Sequence cannot exceed 256 steps.');

            return;
        }

        $steps = [];
        foreach ($decoded as $step) {
            if (! is_scalar($step)) {
                continue;
            }
            $label = trim((string) $step);
            if ($label !== '') {
                $steps[] = $label;
            }
        }

        $this->resetErrorBag('sequenceJson');
        $this->sequence = $steps;
    }

    public function loadAbcFile(string $content): void
    {
        $trimmed = trim($content);
        if ($trimmed === '') {
            $this->addError('abcSource', 'Imported ABC content is empty.');

            return;
        }

        if (strlen($trimmed) > 262_144) {
            $this->addError('abcSource', 'Imported ABC file exceeds 256 KB.');

            return;
        }

        $this->resetErrorBag('abcSource');
        $this->abcSource = $trimmed;
    }

    public function newAbc(string $key = 'G'): void
    {
        $safeKey = preg_match('/^[A-G][#b]?m?$/', trim($key)) ? trim($key) : 'G';
        $safeBpm = max(40, min(240, $this->bpm));

        $this->resetErrorBag('abcSource');
        $this->abcSource = "X:1\nT:New Tune\nM:4/4\nL:1/4\nQ:1/4={$safeBpm}\nK:{$safeKey}\n";
    }

    public function render(): View
    {
        $this->normalizeConfigKeys();

        $trebleTopologies = config('accordion.topologies.treble', []);
        $bassTopologies = config('accordion.topologies.bass', []);
        $trebleTunings = config('accordion.tunings.treble', []);
        $bassTunings = config('accordion.tunings.bass', []);

        $trebleTopology = $trebleTopologies[$this->trebleTopologyKey] ?? [];
        $bassTopology = $bassTopologies[$this->bassTopologyKey] ?? [];
        $trebleTuning = $trebleTunings[$this->trebleTuningKey] ?? [];
        $bassTuning = $bassTunings[$this->bassTuningKey] ?? [];
        $rankSemitones = $trebleTuning['semitones'] ?? [0, 0, 0];

        $parsedEvents = $this->parseAbcBody($this->abcSource);
        $tablatureEvents = (new AbcTablatureResolver())->resolve(
            events: $parsedEvents,
            tuning: [
                'treble' => $trebleTuning,
                'bass' => $bassTuning,
            ],
            voiceMode: $this->voiceMode ?? 'both',
            preferredDirection: $this->bellowsDirection ?? 'push',
        );

        return view('livewire.song-studio', [
            'trebleTopologies' => $trebleTopologies,
            'bassTopologies' => $bassTopologies,
            'trebleTunings' => $trebleTunings,
            'bassTunings' => $bassTunings,
            'trebleTopology' => $trebleTopology,
            'bassTopology' => $bassTopology,
            'trebleTuning' => $trebleTuning,
            'bassTuning' => $bassTuning,
            'trebleSlots' => AccordionLayout::computeSlots($trebleTopology),
            'rankSemitones' => $rankSemitones,
            'tablatureEvents' => $tablatureEvents,
        ]);
    }

    private function normalizeConfigKeys(): void
    {
        $trebleTopologies = config('accordion.topologies.treble', []);
        $bassTopologies = config('accordion.topologies.bass', []);
        $trebleTunings = config('accordion.tunings.treble', []);
        $bassTunings = config('accordion.tunings.bass', []);

        if ($trebleTopologies !== [] && ! array_key_exists($this->trebleTopologyKey, $trebleTopologies)) {
            $this->trebleTopologyKey = (string) array_key_first($trebleTopologies);
        }

        if ($bassTopologies !== [] && ! array_key_exists($this->bassTopologyKey, $bassTopologies)) {
            $this->bassTopologyKey = (string) array_key_first($bassTopologies);
        }

        if ($trebleTunings !== [] && ! array_key_exists($this->trebleTuningKey, $trebleTunings)) {
            $this->trebleTuningKey = (string) array_key_first($trebleTunings);
        }

        if ($bassTunings !== [] && ! array_key_exists($this->bassTuningKey, $bassTunings)) {
            $this->bassTuningKey = (string) array_key_first($bassTunings);
        }
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function parseAbcBody(string $abc): array
    {
        $events = [];
        $currentVoice = 'treble';
        $defaultUnitBeats = 0.5;
        $index = 0;

        foreach (preg_split('/\R/', $abc) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '%%')) {
                continue;
            }

            if (preg_match('/^L:(\d+)\/(\d+)$/', $line, $lm)) {
                $denom = max(1, (int) $lm[2]);
                $defaultUnitBeats = ((int) $lm[1] / $denom) * 4.0;
                continue;
            }

            if (preg_match('/^[A-Za-z]:/', $line)) {
                continue;
            }

            if (preg_match('/^V:(\d+)\s+(treble|bass)/i', $line, $vm)) {
                $currentVoice = strtolower($vm[2]);
                continue;
            }

            if (preg_match_all('/"([^"]+)"/', $line, $chords)) {
                foreach ($chords[1] as $chord) {
                    $events[] = [
                        'index' => $index++,
                        'voice' => 'bass',
                        'beats' => max(0.25, $defaultUnitBeats),
                        'notes' => [$chord],
                    ];
                }
            }

            $stripped = preg_replace('/"[^"]*"|\|[:\]\[]*|[:\]\[]*\|/', ' ', $line) ?? '';
            preg_match_all('/(\^{1,2}|_{1,2}|=)?([A-Ga-g])([,\']*)(\d*)/', $stripped, $matches, PREG_SET_ORDER);

            foreach ($matches as $m) {
                $acc = $m[1];
                $letter = $m[2];
                $octMarks = $m[3];
                $length = $m[4] !== '' ? (float) $m[4] : 1.0;

                $octave = ctype_upper($letter) ? 4 : 5;
                $octave += substr_count($octMarks, "'") - substr_count($octMarks, ',');

                $accidental = match ($acc) {
                    '^' => '#',
                    '^^' => '##',
                    '_' => 'b',
                    '__' => 'bb',
                    default => '',
                };

                $events[] = [
                    'index' => $index++,
                    'voice' => $currentVoice,
                    'beats' => max(0.25, $length * $defaultUnitBeats),
                    'notes' => [strtoupper($letter).$accidental.$octave],
                ];
            }
        }

        return $events;
    }
}
