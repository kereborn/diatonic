<?php

namespace App\Livewire;

use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\Session;

class Config extends Studio
{
    public string $mode = 'config';

    public function mount(): void
    {
        if (method_exists(Studio::class, 'mount')) {
            parent::mount();
        }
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

    public function render(): View
    {
        $view = parent::render();
        $data = method_exists($view, 'getData') ? $view->getData() : [];
        $source = $data['studio'] ?? $data['workspace'] ?? $data;
        $saved = Session::get('studio.config', []);

        $tunings = $data['tunings']
            ?? $data['tuningOptions']
            ?? (is_array($source) ? ($source['tunings'] ?? $source['tuningOptions'] ?? null) : null)
            ?? config('studio.tunings', []);

        return view('livewire.config', array_merge($data, [
            'mode' => 'config',
            'savedConfig' => is_array($saved) ? $saved : [],
            'tunings' => is_array($tunings) ? $tunings : [],
            'abc' => $data['abc'] ?? (is_array($source) ? ($source['abc'] ?? '') : ''),
            'events' => $data['events'] ?? (is_array($source) ? ($source['events'] ?? []) : []),
            'bpm' => $data['bpm'] ?? (is_array($source) ? ($source['bpm'] ?? 120) : 120),
            'bellowsDirection' => $data['bellowsDirection'] ?? (is_array($source) ? ($source['bellowsDirection'] ?? 'pull') : 'pull'),
            'buttonRowMap' => $data['buttonRowMap'] ?? (is_array($source) ? ($source['buttonRowMap'] ?? []) : []),
            'pullButtonRowMap' => $data['pullButtonRowMap'] ?? (is_array($source) ? ($source['pullButtonRowMap'] ?? []) : []),
        ]));
    }
}
