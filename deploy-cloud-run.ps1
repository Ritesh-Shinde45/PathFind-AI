<#
.SYNOPSIS
  Deploys PathFind AI to Google Cloud Run (asia-south1) and optionally rebuilds the Android APK against the live URL.
#>
param(
    [string]$ProjectId = "",
    [string]$Region = "asia-south1",
    [string]$ServiceName = "pathfind-ai",
    [switch]$RebuildAndroidApk
)

$ErrorActionPreference = "Stop"

# Refresh PATH in current PowerShell session so newly installed gcloud works immediately
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
    $gcloudCmd = "$env:LOCALAPPDATA\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
    if (Test-Path $gcloudCmd) { Set-Alias -Name gcloud -Value $gcloudCmd }
    else { throw "Google Cloud SDK (gcloud) not found. Install via: winget install --id Google.CloudSDK" }
}

Push-Location $PSScriptRoot
try {
    Write-Host "Checking Google Cloud authentication..." -ForegroundColor Cyan
    $prevErr = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $activeAcct = (gcloud auth list --filter="status:ACTIVE" --format="value(account)" 2>$null)
    $ErrorActionPreference = $prevErr

    if (-not $activeAcct) {
        Write-Host "Launching interactive Google Cloud login..." -ForegroundColor Yellow
        $ErrorActionPreference = "Continue"
        gcloud auth login
        if ($LASTEXITCODE -ne 0) { throw "Google Cloud login failed." }
        $ErrorActionPreference = "Stop"
    } else {
        Write-Host "Authenticated as: $activeAcct" -ForegroundColor Green
    }

    if (-not $ProjectId) {
        Write-Host "`nAvailable GCP Projects:" -ForegroundColor Cyan
        $ErrorActionPreference = "Continue"
        gcloud projects list --format="table(projectId,name,lifecycleState)"
        $ErrorActionPreference = "Stop"
        $ProjectId = Read-Host "`nEnter your billing-enabled GCP Project ID"
    }
    if (-not $ProjectId) { throw "GCP Project ID is required." }

    $ErrorActionPreference = "Continue"
    gcloud config set project $ProjectId
    if ($LASTEXITCODE -ne 0) { throw "Failed to set GCP project $ProjectId." }

    Write-Host "Enabling Cloud Run, Cloud Build, and Artifact Registry APIs..." -ForegroundColor Cyan
    gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
    if ($LASTEXITCODE -ne 0) { throw "Failed to enable GCP APIs (check billing on $ProjectId)." }
    $ErrorActionPreference = "Stop"

    $geminiKey = $env:GEMINI_API_KEY
    if (-not $geminiKey) {
        $sec = Read-Host "Enter GEMINI_API_KEY (leave blank to deploy in explicit DEMO MODE)" -AsSecureString
        if ($sec.Length -gt 0) {
            $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
            try { $geminiKey = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr) }
            finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
        }
    }

    $envVars = "GEMINI_MODEL=gemini-2.5-flash"
    if ($geminiKey) {
        $envVars = "$envVars,GEMINI_API_KEY=$geminiKey"
        Write-Host "Deploying with live GEMINI_API_KEY configured..." -ForegroundColor Green
    } else {
        Write-Host "Deploying without GEMINI_API_KEY (explicit DEMO MODE active)..." -ForegroundColor Yellow
    }

    $ErrorActionPreference = "Continue"
    gcloud run deploy $ServiceName `
        --source . `
        --region $Region `
        --allow-unauthenticated `
        --port 8080 `
        --memory 1Gi `
        --quiet `
        --set-env-vars $envVars
    if ($LASTEXITCODE -ne 0) { throw "Cloud Run deployment failed." }

    $serviceUrl = (gcloud run services describe $ServiceName --region $Region --format="value(status.url)")
    $ErrorActionPreference = "Stop"
    Write-Host "`nLive Cloud Run URL: $serviceUrl" -ForegroundColor Green

    if ($RebuildAndroidApk -and $serviceUrl) {
        Write-Host "`nRebuilding Android APK pointed at $serviceUrl ..." -ForegroundColor Cyan
        Push-Location "frontend"
        try {
            $env:VITE_API_BASE_URL = $serviceUrl
            npm run build
            npx cap sync android
            $env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
            $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
            $ksFile = Join-Path $PSScriptRoot "frontend\android\app\pathfind-release.keystore"
            if (Test-Path $ksFile) {
                $env:PATHFIND_KEYSTORE_PATH = $ksFile
                $env:PATHFIND_KEYSTORE_PASSWORD = "PathFindDemo2026!"
                $env:PATHFIND_KEY_ALIAS = "pathfind_release"
                $env:PATHFIND_KEY_PASSWORD = "PathFindDemo2026!"
            }
            Push-Location "android"
            .\gradlew.bat assembleRelease --no-daemon
            Pop-Location
            Copy-Item "android\app\build\outputs\apk\release\app-release.apk" (Join-Path $PSScriptRoot "release-artifacts\PathFind-AI.apk") -Force
            Write-Host "Updated signed APK saved to release-artifacts\PathFind-AI.apk" -ForegroundColor Green
        } finally {
            Pop-Location
        }
    }
} finally {
    Pop-Location
}
