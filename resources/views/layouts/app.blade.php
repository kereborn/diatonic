<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $title ?? config('app.name', 'Diatonic') }}</title>
    @vite(['resources/css/app.css', 'resources/js/app.js'])
    @livewireStyles
</head>
<body>
<header class="app-header">
    <nav class="app-nav">
        <a href="{{ route('home') }}" class="app-brand">Diatonic</a>
        <a href="{{ route('topologies.index') }}" class="app-nav-link">Topologies</a>
        <a href="{{ route('studio') }}" class="app-nav-link">Studio</a>
    </nav>
</header>

<main class="app-main">
    {{ $slot ?? '' }}
    @yield('content')
</main>

@livewireScripts
</body>
</html>
