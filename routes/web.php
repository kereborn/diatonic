<?php

use App\Livewire\SongStudio;
use App\Livewire\TopologyEditor;
use Illuminate\Support\Facades\Route;

Route::view('/', 'welcome')->name('home');
Route::get('/topologies', TopologyEditor::class)->name('topologies.index');
Route::get('/studio', SongStudio::class)->name('studio');
