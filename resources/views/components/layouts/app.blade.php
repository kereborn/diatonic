<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" data-theme="system">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Diatonic Studio</title>
    <script>
        (function () {
            const saved = localStorage.getItem('studio-theme');
            const theme = saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
            document.documentElement.setAttribute('data-theme', theme);
        })();
    </script>
    @vite(['resources/css/app.css', 'resources/js/app.js'])
    @livewireStyles
</head>
<body>
{{ $slot }}
@livewireScripts
</body>
</html>
