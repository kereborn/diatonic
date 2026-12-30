<?php

use Illuminate\Support\Facades\Route;
use App\Livewire\Studio;
use App\Livewire\Chords;

Route::view('/', 'welcome')->name('home');

// routes/web.php
Route::livewire('/studio', \App\Livewire\Studio::class)->name('studio');
Route::livewire('/chords', \App\Livewire\Chords::class)->name('chords');
Route::livewire('/config', \App\Livewire\Config::class)->name('config');
