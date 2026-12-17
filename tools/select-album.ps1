param([Parameter(Mandatory)][string]$Album)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$shared = Join-Path ([Environment]::GetFolderPath('MyPictures')) 'iCloud Photos/Shared'
$folder = Get-ChildItem -LiteralPath $shared -Directory | Where-Object { $_.Name -eq $Album }
if (!$folder -or $folder.LinkType) { throw 'Select an existing iCloud shared album folder.' }
if (!(Get-ChildItem -LiteralPath $folder.FullName -File | Where-Object { $_.Extension -match '^\.(jpe?g|png|webp)$' } | Select-Object -First 1)) { throw 'No compatible photos found.' }
$file = 'docker-compose.override.yml'
if ((Test-Path $file) -and !(Select-String -LiteralPath $file -SimpleMatch 'x-household-album' -Quiet)) { throw 'Existing Compose override needs to be preserved.' }
$mount = @{type='bind'; source=$folder.FullName.Replace('\','/').Replace('$','$$'); target='/photos/shared'; read_only=$true; bind=@{create_host_path=$false}}
$settings = @{'x-household-album'=$true; services=@{burrow=@{environment=@{FAMILY_SHARED_ALBUM=$folder.Name.Replace('$','$$')}; volumes=@($mount)}}}
$settings | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $file -Encoding utf8
docker compose config --quiet
if ($LASTEXITCODE -ne 0) { throw 'Check album mount configuration.' }
docker compose up -d --no-build burrow
