<?php

use App\Livewire\Studio\Workspace;
use Illuminate\Support\Facades\Route;

Route::view('/', 'welcome')->name('home');

Route::get('/studio', Workspace::class)->name('studio');
