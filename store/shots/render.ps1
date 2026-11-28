# Renders Chrome Web Store screenshots and the small promo tile into store/assets.
# Uses the real built popup with mock.js standing in for chrome.* and a made-up store.
# Run from the repo root:  powershell -ExecutionPolicy Bypass -File store/shots/render.ps1
$ErrorActionPreference = 'Stop'
$repo = Resolve-Path "$PSScriptRoot\..\.."
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$port = 8765
$root = Join-Path $env:TEMP 'storescope-shots'
$out = Join-Path $repo 'store\assets'

Push-Location $repo
npm run build | Out-Null
Pop-Location

Remove-Item -Recurse -Force $root -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $root, $out | Out-Null
Copy-Item -Recurse "$repo\dist\*" $root
Copy-Item "$PSScriptRoot\mock.js", "$PSScriptRoot\frame.html" $root
$popup = Join-Path $root 'popup\index.html'
(Get-Content -Raw $popup).Replace('<script type="module"', '<script src="/mock.js"></script><script type="module"') | Set-Content -Encoding utf8 $popup

$shots = @(
  @{ file = 'screenshot-1-overview'; view = 'overview'; title = 'See how any Shopify store is built'; sub = 'Theme, store stats and every ad pixel, one click from the toolbar.' },
  @{ file = 'screenshot-2-apps'; view = 'apps'; title = 'Spot every app they use'; sub = 'Reviews, email & SMS, upsells, subscriptions and 50+ more, grouped by category.' },
  @{ file = 'screenshot-3-products'; view = 'products'; title = 'Find their bestsellers'; sub = 'Top 30 in rank order, launch pace per week and a full CSV export of every variant.' },
  @{ file = 'screenshot-4-tracking'; view = 'tracking'; title = 'Track price changes daily'; sub = 'New products, price drops, sales and sell-outs in one feed, with price history per product.' },
  @{ file = 'marquee-promo-tile'; kind = 'marquee'; view = 'overview'; title = 'See how any Shopify store is built'; sub = 'Theme, apps, ad pixels, bestsellers and daily price tracking for any Shopify store.'; w = 1400; h = 560 },
  @{ file = 'small-promo-tile'; kind = 'tile'; sub = 'See how any Shopify store is built'; w = 440; h = 280 }
)

Add-Type -AssemblyName System.Drawing
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$quality = New-Object Drawing.Imaging.EncoderParameters 1
$quality.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), 95L

$server = Start-Process python -ArgumentList '-m', 'http.server', $port, '--bind', '127.0.0.1', '--directory', $root -PassThru -WindowStyle Hidden
try {
  Start-Sleep -Seconds 1
  foreach ($s in $shots) {
    $w = if ($s.w) { $s.w } else { 1280 }
    $h = if ($s.h) { $s.h } else { 800 }
    $query = ($s.GetEnumerator() | Where-Object { $_.Key -in 'view', 'title', 'sub', 'kind' } | ForEach-Object { "$($_.Key)=$([uri]::EscapeDataString($_.Value))" }) -join '&'
    $png = Join-Path $root "$($s.file).png"
    $profileDir = Join-Path $root 'profile'
    Start-Process $chrome -Wait -ArgumentList '--headless=new', '--disable-gpu', '--hide-scrollbars', '--lang=en-US', "--user-data-dir=$profileDir", "--window-size=$w,$h", '--virtual-time-budget=10000', "--screenshot=$png", "http://127.0.0.1:$port/frame.html?$query"
    # Web Store wants JPEG or 24-bit PNG with no alpha: flatten onto white and save as JPEG.
    $src = [Drawing.Image]::FromFile($png)
    $bmp = New-Object Drawing.Bitmap $w, $h, ([Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.Clear([Drawing.Color]::White)
    $g.DrawImage($src, 0, 0, $w, $h)
    $g.Dispose(); $src.Dispose()
    $bmp.Save((Join-Path $out "$($s.file).jpg"), $jpeg, $quality)
    $bmp.Dispose()
    "$($s.file).jpg"
  }

  # Bare popups for the website (docs/img): 2x, transparent, cropped to the popup's height.
  $site = Join-Path $repo 'docs\img'
  New-Item -ItemType Directory -Force $site | Out-Null
  foreach ($view in 'overview', 'apps', 'products', 'tracking') {
    $png = Join-Path $root "bare-$view.png"
    Start-Process $chrome -Wait -ArgumentList '--headless=new', '--disable-gpu', '--hide-scrollbars', '--lang=en-US', "--user-data-dir=$profileDir", '--window-size=380,590', '--force-device-scale-factor=2', '--default-background-color=00000000', '--virtual-time-budget=10000', "--screenshot=$png", "http://127.0.0.1:$port/frame.html?kind=bare&view=$view"
    $src = [Drawing.Bitmap]::FromFile($png)
    $h = $src.Height
    while ($h -gt 1 -and $src.GetPixel([int]($src.Width / 2), $h - 1).A -eq 0) { $h-- }
    $crop = $src.Clone((New-Object Drawing.Rectangle 0, 0, $src.Width, $h), $src.PixelFormat)
    $src.Dispose()
    $crop.Save((Join-Path $site "popup-$view.png"), [Drawing.Imaging.ImageFormat]::Png)
    $crop.Dispose()
    "docs/img/popup-$view.png"
  }
  Copy-Item (Join-Path $out 'marquee-promo-tile.jpg') (Join-Path $site 'og.jpg')
} finally {
  Stop-Process -Id $server.Id -ErrorAction SilentlyContinue
}

# Store icon: Web Store guidelines want 96x96 artwork centred in 128x128 with transparent padding.
$src = [Drawing.Image]::FromFile("$repo\public\icons\128.png")
$icon = New-Object Drawing.Bitmap 128, 128, ([Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [Drawing.Graphics]::FromImage($icon)
$g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, 16, 16, 96, 96)
$g.Dispose(); $src.Dispose()
$icon.Save((Join-Path $out 'store-icon-128.png'), [Drawing.Imaging.ImageFormat]::Png)
$icon.Dispose()
'store-icon-128.png'
