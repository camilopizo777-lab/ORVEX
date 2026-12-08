# Genera un ZIP limpio de ORVEX para la Ejecución #3 de QA.
# Excluye backups, .git, node_modules, vendor y artefactos que confundieron al escáner.
# Uso: powershell -File scripts\package-clean-zip.ps1 [-Salida orvex-clean-source.zip]
param([string]$Salida = 'orvex-clean-source.zip')

$raiz = Split-Path -Parent $PSScriptRoot
$destino = Join-Path $raiz $Salida
if (Test-Path $destino) { Remove-Item $destino -Force }

$excluir = @(
    '.git\', '.venv\', 'node_modules\', 'frontend\dist\', 'backend\vendor\',
    'backend\storage\app\backups\', 'backend\storage\logs\',
    'backend\storage\framework\cache\', 'backend\storage\framework\sessions\',
    'backend\storage\framework\views\', '.zip', '.tar.gz', '.log', '.env'
)

$incluir = @('AGENTS.md', 'README.md', 'GUIA_ESTUDIO.md', 'compose.yaml',
    'compose.local.yaml', 'compose.dev-postgres.yaml', 'compose.production-media.yaml',
    'nginx.conf', 'Dockerfile', 'ai-service', 'scripts', 'docs', 'backend', 'frontend')

$archivos = Get-ChildItem -Path $raiz -Recurse -File | Where-Object {
    $rel = $_.FullName.Substring($raiz.Length + 1)
    $seleccionado = $incluir | Where-Object { $rel -eq $_ -or $rel.StartsWith($_ + '\') }
    $descartado = $excluir | Where-Object { $rel -like "*$_*" }
    $seleccionado -and -not $descartado
}

Compress-Archive -Path $archivos.FullName -DestinationPath $destino -CompressionLevel Optimal
Write-Output "ZIP limpio generado: $destino ($($archivos.Count) archivos)"
