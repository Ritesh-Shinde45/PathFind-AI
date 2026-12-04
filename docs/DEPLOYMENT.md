# PathFind AI — Deployment, GitHub Release & Android Signing Guide

## 1. GitHub Repository & v1.0.0 APK Release (`Ritesh-Shinde45/PathFind-AI`)

Install and authenticate the GitHub CLI (`gh`), then create the public repository, push `main`, and upload `PathFind-AI.apk` as a release asset:

```powershell
# 1. Install GitHub CLI (if not installed)
winget install --id GitHub.cli

# 2. Authenticate interactively (never paste tokens into source files)
gh auth login

# 3. Check if repository exists; create public repository if absent
gh repo view Ritesh-Shinde45/PathFind-AI 2>$null || gh repo create Ritesh-Shinde45/PathFind-AI --public --source=. --remote=origin --push

# 4. Push main branch
git push -u origin main

# 5. Create v1.0.0 release with PathFind-AI.apk asset
gh release create v1.0.0 release-artifacts/PathFind-AI.apk `
  --title "PathFind AI v1.0.0" `
  --notes "PathFind AI v1.0.0 — Pune Metro Accessibility Infrastructure Intelligence MVP (Signed Release APK)"
```

Expected verified download URL once published:
`https://github.com/Ritesh-Shinde45/PathFind-AI/releases/download/v1.0.0/PathFind-AI.apk`

---

## 2. Google Cloud Run Deployment (Live Demo)

- **Live Service URL**: `https://pathfind-ai-796912237918.asia-south1.run.app`
- **GCP Project ID**: `project-7c06c444-8565-411b-9c1` (`asia-south1`)
- **Hackathon Sandbox Scope**: Publicly accessible concept demo using synthetic data and `DEMO_CONTACT_EMAIL=riteshdadashinde472@gmail.com` (never contacts external authorities).

Install and authenticate Google Cloud CLI (`gcloud`), enable Cloud Run & Artifact Registry, and deploy using the root `Dockerfile` (or run `.\deploy-cloud-run.ps1 -RebuildAndroidApk`):

```powershell
# 1. Install Google Cloud CLI (if not installed)
winget install --id Google.CloudSDK

# 2. Authenticate and select your billing-enabled GCP project
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID

# 3. Enable required APIs
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

# 4. Deploy PathFind AI publicly for hackathon judging
gcloud run deploy pathfind-ai `
  --source . `
  --region asia-south1 `
  --allow-unauthenticated `
  --port 8080 `
  --set-env-vars "GEMINI_MODEL=gemini-2.5-flash,DATABASE_URL=YOUR_POSTGRES_POSTGIS_URL" `
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
```

> **Note**: For quick hackathon evaluation without managed Cloud SQL, omitting `DATABASE_URL` falls back to local container SQLite DEMO DATA (ephemeral across container restarts). For persistent production storage, connect Cloud SQL for PostgreSQL with the `postgis` extension enabled.

---

## 3. Android Signed APK Build (Capacitor)

The Capacitor Android project lives in `frontend/android` (`appId: com.ritesh.pathfindai`, `appName: PathFind AI`).

To sign with your own production keystore:
```powershell
# Generate a keystore (if needed)
keytool -genkeypair -v -keystore my-release.keystore -alias pathfind_release -keyalg RSA -keysize 2048 -validity 10000

# Build web assets, sync Capacitor, and build signed release APK
cd frontend
$env:VITE_API_BASE_URL = "https://YOUR_CLOUD_RUN_URL"
npm run build
npx cap sync android

$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:PATHFIND_KEYSTORE_PATH = "C:\path\to\my-release.keystore"
$env:PATHFIND_KEYSTORE_PASSWORD = "YOUR_STORE_PASSWORD"
$env:PATHFIND_KEY_ALIAS = "pathfind_release"
$env:PATHFIND_KEY_PASSWORD = "YOUR_KEY_PASSWORD"
cd android
.\gradlew.bat assembleRelease
```
The signed APK is output to `frontend/android/app/build/outputs/apk/release/app-release.apk`.
