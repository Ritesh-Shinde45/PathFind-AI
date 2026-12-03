# One-command local startup for PathFind AI (Windows PowerShell)
$ErrorActionPreference = "Stop"

Write-Host "Starting PathFind AI local development stack..." -ForegroundColor Cyan

if (-not (Test-Path "backend\.venv\Scripts\python.exe")) {
    Write-Host "Creating Python virtual environment..."
    py -3.13 -m venv backend\.venv
    backend\.venv\Scripts\pip.exe install -r backend\requirements.txt
}

if (-not (Test-Path "frontend\node_modules")) {
    Write-Host "Installing frontend dependencies..."
    Push-Location frontend
    npm install
    Pop-Location
}

Write-Host "Running Alembic database migrations..."
Push-Location backend
.\.venv\Scripts\alembic.exe upgrade head
Pop-Location

Write-Host "Launching FastAPI backend on http://localhost:8000 ..." -ForegroundColor Green
$backendProc = Start-Process -FilePath "backend\.venv\Scripts\uvicorn.exe" `
    -ArgumentList "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
    -WorkingDirectory "backend" -PassThru

Write-Host "Launching Vite frontend on http://localhost:5173 ..." -ForegroundColor Green
try {
    Push-Location frontend
    npm run dev
} finally {
    Pop-Location
    if ($backendProc -and -not $backendProc.HasExited) {
        Stop-Process -Id $backendProc.Id -Force
    }
}
