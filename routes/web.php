<?php

use Illuminate\Support\Facades\Route;
use App\Livewire\Studio;
use App\Livewire\Chords;

Route::view('/', 'welcome')->name('home');

Route::get('/studio', Studio::class)->name('studio');
Route::get('/chords', Chords::class)->name('chords');
