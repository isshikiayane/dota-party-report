param(
  [string]$ZipPath = (Join-Path (Get-Location) 'work\dota-party-report-minitool.zip')
)

Add-Type -AssemblyName System.IO.Compression.FileSystem

function Read-ZipText($Entry) {
  $reader = New-Object System.IO.StreamReader($Entry.Open())
  try { return $reader.ReadToEnd() }
  finally { $reader.Dispose() }
}

$archive = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ZipPath).Path)
try {
  $entries = @($archive.Entries)
  $files = @($entries | Where-Object { -not $_.FullName.EndsWith('/') })
  $allowed = @('.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.woff', '.woff2', '.json')
  $badExt = @($files | Where-Object { [IO.Path]::GetExtension($_.FullName).ToLowerInvariant() -notin $allowed })
  $badNames = @($files | Where-Object { $_.FullName -match '(^|/)(node_modules|\.git|__MACOSX)(/|$)|\.map$|(^|/)(vite|webpack)\.config\.' })
  $indexEntry = $entries | Where-Object { $_.FullName -eq 'index.html' } | Select-Object -First 1
  $scriptEntry = $entries | Where-Object { $_.FullName -eq 'assets/main.js' } | Select-Object -First 1
  $indexText = if ($indexEntry) { Read-ZipText $indexEntry } else { '' }
  $scriptText = if ($scriptEntry) { Read-ZipText $scriptEntry } else { '' }
  $allText = $indexText + "`n" + $scriptText

  $patterns = @(
    'https?://', 'fetch\s*\(', 'XMLHttpRequest', 'new\s+WebSocket', 'new\s+EventSource',
    'RTCPeerConnection', 'navigator\.geolocation', 'navigator\.clipboard', 'execCommand',
    'navigator\.(bluetooth|usb|hid|serial|getBattery|connection|credentials|locks|storage|serviceWorker)',
    'enumerateDevices', 'getDisplayMedia', 'new\s+(Worker|SharedWorker|Accelerometer|Gyroscope|Magnetometer)',
    'Device(Motion|Orientation)Event', 'requestFullscreen', 'webkitRequestFullscreen',
    'eval\s*\(', 'new\s+Function', 'WebAssembly', 'window\.open', 'window\.prompt',
    'location\.(href|assign)', 'target=["'']_blank', '<form', 'download=', '<iframe', '<object',
    'onclick=', 'onerror=', '<script\s*>', 'type=["'']module', '<base\b'
  )
  $policyHits = @($patterns | Where-Object { [regex]::IsMatch($allText, $_, [Text.RegularExpressions.RegexOptions]::IgnoreCase) })

  [pscustomobject][ordered]@{
    ZipPath = (Resolve-Path -LiteralPath $ZipPath).Path
    ZipBytes = (Get-Item -LiteralPath $ZipPath).Length
    Under10MB = ((Get-Item -LiteralPath $ZipPath).Length -le 10MB)
    EntryCount = $entries.Count
    FileCount = $files.Count
    RootIndex = (@($files | Where-Object { $_.FullName -eq 'index.html' }).Count -eq 1)
    AllowedExtensions = ($badExt.Count -eq 0)
    NoDevJunk = ($badNames.Count -eq 0)
    NoPolicyHits = ($policyHits.Count -eq 0)
    MainScriptPresent = ($null -ne $scriptEntry)
    IndexHasViewport = ($indexText -match 'width=device-width, initial-scale=1\.0.*viewport-fit=cover')
    IndexHasLocalScript = ($indexText -match '<script\s+src="\./assets/main\.js"')
    InlineScriptCount = ([regex]::Matches($indexText, '<script\s*>', [Text.RegularExpressions.RegexOptions]::IgnoreCase)).Count
    PolicyHits = ($policyHits -join ', ')
  } | Format-List
} finally {
  $archive.Dispose()
}

Get-FileHash -Algorithm SHA256 -LiteralPath $ZipPath | Select-Object Algorithm, Hash, Path | Format-List
