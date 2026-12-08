# Covers are 3D renders: blender -b -P tools/render-thumbs.py, then python tools/make-thumbs.py. This script never overwrites them.
# Generates previews/<id>-share.png (from the cover), previews/site-share.png, img/icon.png and play/<id>/index.html
# for every js/games/*.js (files starting with _ and manifest.js are skipped). Needs Chrome.
# Usage: tools\make-previews.ps1 [-Only four-in-a-row] [-IncludeDemo] [-SharesOnly]
param([string]$Only = '', [switch]$IncludeDemo, [switch]$SharesOnly)
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$base = 'https://l3dprints26.github.io/party-arcade/'
$pv = Join-Path $root 'previews'; New-Item -ItemType Directory -Force $pv | Out-Null
function Url($rel) { 'file:///' + ((Join-Path $root $rel) -replace '\\', '/') }
function Shot($url, $out, $w, $h) {
  & $chrome --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 "--screenshot=$out" "--window-size=$w,$h" --virtual-time-budget=3000 $url 2>$null | Out-Null
  if (-not (Test-Path $out)) { throw "screenshot failed: $out" }
}
function Enc($s) { [System.Net.WebUtility]::HtmlEncode($s) }

if (-not $SharesOnly) { Shot (Url 'img/icon.svg') (Join-Path $root 'img\icon.png') 180 180 }
$ids = Get-ChildItem (Join-Path $root 'js\games') -Filter *.js | Where-Object { $_.Name -ne 'manifest.js' -and ($IncludeDemo -or -not $_.Name.StartsWith('_')) } | ForEach-Object { $_.BaseName }
foreach ($id in $ids) {
  if ($Only -and $id -ne $Only) { continue }
  $u = (Url 'tools/preview.html') + "?id=$id"
  $cover = Join-Path $pv "$id-cover.png"
  if (-not (Test-Path $cover)) { Shot "$u&mode=cover" $cover 512 512; Write-Warning "$id has no 3D render yet, used the drawing" }
  Shot "$u&mode=share" (Join-Path $pv "$id-share.png") 1200 630
  if ($SharesOnly) { Write-Host "ok $id"; continue }
  $dom = & $chrome --headless=new --disable-gpu --virtual-time-budget=3000 --dump-dom "$u&mode=meta" 2>$null | Out-String
  if ($dom -notmatch '<pre id="meta"[^>]*>(.*?)</pre>') { Write-Warning "no meta for $id"; continue }
  $m = [System.Net.WebUtility]::HtmlDecode($Matches[1]) | ConvertFrom-Json
  $title = Enc "$($m.title) - Party Arcade"
  $extra = 'Play in your browser.'; if ($m.party) { $extra = 'Play online with friends using a 4 digit code.' }
  $desc = Enc ($m.tagline + ' ' + $extra)
  $img = "${base}previews/$id-share.png"; $page = "${base}play/$id/"
  $dir = Join-Path $root "play\$id"; New-Item -ItemType Directory -Force $dir | Out-Null
  $html = @"
<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>$title</title>
<meta name="description" content="$desc">
<meta property="og:type" content="website"><meta property="og:site_name" content="Party Arcade">
<meta property="og:title" content="$title"><meta property="og:description" content="$desc">
<meta property="og:image" content="$img"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:url" content="$page">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="$title"><meta name="twitter:description" content="$desc"><meta name="twitter:image" content="$img">
<link rel="icon" type="image/svg+xml" href="../../img/icon.svg"><link rel="apple-touch-icon" href="../../img/icon.png">
<script>location.replace('../../#/play/$id');</script>
</head><body style="background:#070c1c"><a href="../../#/play/$id" style="color:#fff;font:16px system-ui">Open $title</a></body></html>
"@
  Set-Content -Encoding utf8 -Path (Join-Path $dir 'index.html') -Value $html
  Write-Host "ok $id"
}
if (-not $Only) { Shot ((Url 'tools/preview.html') + '?id=site&mode=share') (Join-Path $pv 'site-share.png') 1200 630; Write-Host 'ok site' }
