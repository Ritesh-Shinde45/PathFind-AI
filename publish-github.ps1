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

Push-Location $PSScriptRoot
try {
    Write-Host "Checking GitHub CLI authentication..." -ForegroundColor Cyan
    gh auth status 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Please complete interactive GitHub login in your browser..." -ForegroundColor Yellow
        gh auth login --hostname github.com --git-protocol https --web
    }

    $repo = "Ritesh-Shinde45/PathFind-AI"
    Write-Host "Checking whether $repo exists..." -ForegroundColor Cyan
    gh repo view $repo 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Creating public repository $repo and pushing main..." -ForegroundColor Green
        gh repo create $repo --public --source=. --remote=origin --push
    } else {
        Write-Host "Repository $repo already exists. Ensuring origin remote & pushing main..." -ForegroundColor Green
        $remotes = git remote
        if ($remotes -notcontains "origin") {
            git remote add origin "https://github.com/$repo.git"
        }
        git push -u origin main
    }

    $apkPath = Join-Path $PSScriptRoot "release-artifacts\PathFind-AI.apk"
    if (-not (Test-Path $apkPath)) {
        throw "APK not found at $apkPath. Build the Android APK first."
    }

    Write-Host "Publishing GitHub Release v1.0.0 with PathFind-AI.apk..." -ForegroundColor Cyan
    gh release view v1.0.0 --repo $repo 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        gh release create v1.0.0 $apkPath `
            --repo $repo `
            --title "PathFind AI v1.0.0" `
            --notes "PathFind AI v1.0.0 — Pune Metro Accessibility Infrastructure Intelligence MVP (Signed Release APK)"
    } else {
        gh release upload v1.0.0 $apkPath --repo $repo --clobber
    }

    Write-Host "`nGitHub Repository: https://github.com/$repo" -ForegroundColor Green
    Write-Host "APK Download URL:  https://github.com/$repo/releases/download/v1.0.0/PathFind-AI.apk" -ForegroundColor Green
} finally {
    Pop-Location
}
