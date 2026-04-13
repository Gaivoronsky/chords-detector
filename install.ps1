$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$REPO_URL = "https://github.com/Gaivoronsky/chords-detector.git"
$ZIP_URL  = "https://github.com/Gaivoronsky/chords-detector/archive/refs/heads/master.zip"
$DIR_NAME = "chords-detector"

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Guitar Chord Detection - Установка" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

# --- Скачивание проекта ---

if (Test-Path $DIR_NAME) {
    Write-Host "[*] Папка '$DIR_NAME' уже существует, пропускаю загрузку." -ForegroundColor Yellow
}
else {
    $useGit = $false
    try {
        git --version | Out-Null
        $useGit = $true
    }
    catch {}

    if ($useGit) {
        Write-Host "[1/3] Клонирование репозитория (git)..." -ForegroundColor Green
        git clone $REPO_URL
    }
    else {
        Write-Host "[1/3] Git не найден, скачиваю ZIP-архив..." -ForegroundColor Yellow
        $zipFile = "$env:TEMP\chords-detector.zip"
        Invoke-WebRequest -Uri $ZIP_URL -OutFile $zipFile -UseBasicParsing
        Write-Host "      Распаковка..." -ForegroundColor Green
        Expand-Archive -Path $zipFile -DestinationPath "." -Force
        # GitHub ZIP extracts to "repo-branch" folder
        if (Test-Path "chords-detector-master") {
            Rename-Item "chords-detector-master" $DIR_NAME
        }
        Remove-Item $zipFile -Force
    }
}

# --- Подготовка ---

Set-Location $DIR_NAME

if ((-not (Test-Path ".env")) -and (Test-Path ".env.example")) {
    Write-Host "[2/3] Создаю .env из .env.example..." -ForegroundColor Green
    Copy-Item ".env.example" ".env"
}
else {
    Write-Host "[2/3] .env уже существует." -ForegroundColor Green
}

# --- Запуск ---

Write-Host "[3/3] Запускаю start.bat..." -ForegroundColor Green
Write-Host ""

Start-Process -FilePath ".\start.bat" -Wait
