# PathFind AI

> **Helping cities become accessible, not just helping people navigate them.**

**PathFind AI** is an Accessibility Infrastructure Intelligence and Prevention System built for the Google Cloud Community Hackathon (GDG Pune), demonstrated around **Civil Court Metro Station, Pune**.

Unlike conventional accessible navigation apps or one-off citizen complaint portals, PathFind AI connects isolated accessibility defects into a temporal **Failure Genealogy**, detects single-point **Network Breakpoints**, quantifies civic burden via an explainable **Accessibility Debt Index**, tracks **Repair Durability**, and generates evidence-backed **Preventive Design Intelligence**.

> **Live Cloud Run Demo**: https://pathfind-ai-796912237918.asia-south1.run.app

---

## Hackathon Concept & Non-Affiliation Notice

1. **Independent Concept Prototype**: PathFind AI is an independent hackathon concept built for GDG Pune. It is **not affiliated with, endorsed by, or connected to any municipal, transit, or government authority**, and no real-world complaints are ever dispatched externally.
2. **Sandbox Contact**: All simulated complaint submissions, escalation previews, and demo review records route solely within this demo sandbox using `riteshdadashinde472@gmail.com`.
3. **DEMO DATA Notice**: All pre-loaded assets, pedestrian segments, reports, interventions, and recommendations around Civil Court Metro Station are **synthetic DEMO DATA** (`is_demo_data = true`).
4. **AI Mode Notice**: Uses the official Google Gen AI SDK (`google-genai`) with Gemini Vision structured JSON output when `GEMINI_API_KEY` is configured. When `GEMINI_API_KEY` is omitted, the backend runs an explicitly labelled **`DEMO MODE`** deterministic analyzer—never presenting mock output as real Gemini inference.
5. **Provenance Separation**: Every asset, segment, and report tracks `field_verified`, `citizen_reported`, `ai_predicted`, or `unknown`. **`Unknown` never means accessible** and is strictly excluded from verified accessible routing.
6. **Evidence vs. Hypotheses**: Gemini Vision separates directly visible `observed_facts` from unverified `possible_root_causes` and explicit `evidence_limitations`. Repairs are never automatically marked verified from visual comparison alone.

---

## Core Innovation Modules

| Module | Purpose | Implementation |
| --- | --- | --- |
| **A. Accessibility Infrastructure Audit** | 10-page civic-tech web & Android workspace | React + TypeScript + Vite + Tailwind + Leaflet/OSM |
| **B. AI Root-Cause Intelligence** | Structured Gemini Vision fact extraction & hypotheses | `google-genai` SDK + Pydantic schema enforcement |
| **C. Failure Genealogy** | Links recurring failures across space, category, and time | Spatial Haversine + NetworkX DAG + PostgreSQL/SQLite |
| **D. Network Breakpoint Detection** | Finds segments that disconnect Metro entrances | NetworkX bridges/shortest paths + GeoPandas + Shapely |
| **E. Repair Durability Intelligence** | Tracks before/after evidence & time-to-recurrence | Immutable event & verification history |
| **F. Accessibility Debt Index** | Explainable burden score across 4 mobility groups | Configurable `SUM(Severity × Duration × Impact × Confidence)` |
| **G. Preventive Design Intelligence** | Structural recommendations from recurring clusters | Evidence-backed engineering & field study briefs |

---

## 10 Implemented Pages

1. **Public Accessibility Map** (`/`) — Leaflet + OpenStreetMap + NetworkX Breakpoint panel + Alternative accessible route checker.
2. **Citizen Defect Reporting** (`/report`) — Upload street photos, auto-extract Gemini structured analysis, submit report into Failure Genealogy.
3. **AI Image Analysis Studio** (`/ai-analysis`) — Inspect observed facts vs. hypotheses vs. evidence limitations & raw JSON.
4. **Infrastructure Hotspot Dashboard** (`/hotspots`) — Spatial hotspots, severity, category, and provenance distributions.
5. **Failure Genealogy Investigation** (`/genealogy`) — Interactive SVG DAG, immutable timeline, mean time to recurrence, inspector hypothesis validation.
6. **Repair Prioritization** (`/prioritization`) — Ranked defect backlog weighted by Debt contribution, network breakpoints, and chronic recurrence.
7. **Before-and-After Repair Verification** (`/verification`) — Log interventions, compare before/after evidence, record 5 human verification outcomes.
8. **Accessibility Debt Dashboard** (`/debt`) — Proposed project metric across Wheelchair, Visual, Elderly, and General pedestrian groups with live weight sliders.
9. **Preventive Design Intelligence** (`/prevention`) — Evidence-backed prevention actions with supporting history and field study checklists.
10. **Inspector / Admin Dashboard** (`/admin`) — Segment field verification controls, evidence archive, audit logs, and demo reset.

---

## Quick Start (One-Command Local Startup)

### Windows (PowerShell)
```powershell
.\start-local.ps1
```

### Linux / macOS
```bash
chmod +x start-local.sh
./start-local.sh
```

Then open **http://localhost:5173** (API docs at **http://localhost:8000/docs**).

### Docker Compose (PostgreSQL + PostGIS + Fullstack App)
```bash
cp .env.example .env
# Optionally set GEMINI_API_KEY in .env
docker compose up --build
```
Open **http://localhost:8080**.

---

## Configuration (`.env`)

See [`.env.example`](.env.example). Never commit secrets.
- `GEMINI_API_KEY`: Optional locally (triggers explicit `DEMO MODE` if empty); recommended in Cloud Run.
- `GEMINI_MODEL`: Defaults to `gemini-2.5-flash`.
- `DATABASE_URL`: PostgreSQL/PostGIS URL in production (`postgresql+psycopg2://...`), or `sqlite:///./pathfind_demo.db` for local demo fallback.

---

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Cloud Run, GitHub Release & Android APK Deployment Guide](docs/DEPLOYMENT.md)

---

## License

MIT — see [LICENSE](LICENSE).
