<#
.SYNOPSIS
  Publishes PathFind AI to GitHub (Ritesh-Shinde45/PathFind-AI) and creates the v1.0.0 release with PathFind-AI.apk.
#>
$ErrorActionPreference = "Stop"

# Refresh PATH in current PowerShell session so newly installed CLIs work immediately
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    $ghExe = "$env:ProgramFiles\GitHub CLI\gh.exe"
    if (Test-Path $ghExe) { Set-Alias -Name gh -Value $ghExe }
    else { throw "GitHub CLI (gh) not found. Install via: winget install --id GitHub.cli" }
}

function Test-NativeCommand {
    param([scriptblock]$Command)
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $Command 2>&1 | Out-Null
        return ($LASTEXITCODE -eq 0)
    } finally {
        $ErrorActionPreference = $prev
    }
}

Push-Location $PSScriptRoot
try {
    Write-Host "Checking GitHub CLI authentication..." -ForegroundColor Cyan
    if (-not (Test-NativeCommand { gh auth status })) {
        Write-Host "Please complete interactive GitHub login in your browser..." -ForegroundColor Yellow
        $ErrorActionPreference = "Continue"
        gh auth login --hostname github.com --git-protocol https --web
        if ($LASTEXITCODE -ne 0) { throw "GitHub authentication failed." }
        $ErrorActionPreference = "Stop"
    }

    $repo = "Ritesh-Shinde45/PathFind-AI"
    Write-Host "Checking whether $repo exists..." -ForegroundColor Cyan
    if (-not (Test-NativeCommand { gh repo view $repo })) {
        Write-Host "Creating public repository $repo and pushing main..." -ForegroundColor Green
        $ErrorActionPreference = "Continue"
        gh repo create $repo --public --source=. --remote=origin --push
        if ($LASTEXITCODE -ne 0) { throw "Failed to create repository $repo." }
        $ErrorActionPreference = "Stop"
    } else {
        Write-Host "Repository $repo already exists. Ensuring origin remote & pushing main..." -ForegroundColor Green
        $remotes = git remote
        if ($remotes -notcontains "origin") {
            git remote add origin "https://github.com/$repo.git"
        }
        $ErrorActionPreference = "Continue"
        git push -u origin main
        if ($LASTEXITCODE -ne 0) { throw "Failed to push to origin main." }
        $ErrorActionPreference = "Stop"
    }

    $apkPath = Join-Path $PSScriptRoot "release-artifacts\PathFind-AI.apk"
    if (-not (Test-Path $apkPath)) {
        throw "APK not found at $apkPath. Build the Android APK first."
    }

    Write-Host "Publishing GitHub Release v1.0.0 with PathFind-AI.apk..." -ForegroundColor Cyan
    if (-not (Test-NativeCommand { gh release view v1.0.0 --repo $repo })) {
        $ErrorActionPreference = "Continue"
        gh release create v1.0.0 $apkPath `
            --repo $repo `
            --title "PathFind AI v1.0.0" `
            --notes "PathFind AI v1.0.0 — Pune Metro Accessibility Infrastructure Intelligence MVP (Signed Release APK)"
        if ($LASTEXITCODE -ne 0) { throw "Failed to create GitHub release v1.0.0." }
        $ErrorActionPreference = "Stop"
    } else {
        $ErrorActionPreference = "Continue"
        gh release upload v1.0.0 $apkPath --repo $repo --clobber
        if ($LASTEXITCODE -ne 0) { throw "Failed to upload APK asset to v1.0.0." }
        $ErrorActionPreference = "Stop"
    }

    Write-Host "`nGitHub Repository: https://github.com/$repo" -ForegroundColor Green
    Write-Host "APK Download URL:  https://github.com/$repo/releases/download/v1.0.0/PathFind-AI.apk" -ForegroundColor Green
} finally {
    Pop-Location
}
