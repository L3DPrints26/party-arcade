# Regenerates js/games/manifest.js from the game files. Files starting with _ are ignored (use -IncludeDemo to add them).
param([switch]$IncludeDemo)
$dir = Join-Path (Split-Path $PSScriptRoot -Parent) 'js\games'
$ids = Get-ChildItem $dir -Filter *.js | Where-Object { $_.Name -ne 'manifest.js' -and ($IncludeDemo -or -not $_.Name.StartsWith('_')) } | Sort-Object Name | ForEach-Object { "'" + $_.BaseName + "'" }
Set-Content -Path (Join-Path $dir 'manifest.js') -Value ("window.ARCADE_GAMES = [" + ($ids -join ', ') + "];") -Encoding ascii
Write-Host ("manifest: " + $ids.Count + " games")
