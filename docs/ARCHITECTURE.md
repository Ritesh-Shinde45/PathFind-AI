# PathFind AI — System Architecture

## High-Level Architecture

```
[ React + Vite + Tailwind + Leaflet/OSM ]  <-- Packaged via Capacitor (com.ritesh.pathfindai)
                  │
                  ▼ REST / Multipart FormData
[ FastAPI + Pydantic v2 Backend ]
   ├── Gemini Vision Service (google-genai SDK + explicit DEMO MODE fallback)
   ├── Failure Genealogy Engine (Spatial Haversine + Category + NetworkX DiGraph)
   ├── Pedestrian Network Intelligence (NetworkX + GeoPandas + Shapely UTM 43N)
   ├── Accessibility Debt Index Engine (Configurable 4-group scoring)
   ├── Repair Durability & Verification Service (Immutable event history)
   └── Preventive Design Intelligence Engine
                  │
                  ▼ SQLAlchemy 2.0 + Alembic
[ PostgreSQL + PostGIS (Production) / SQLite (Local DEMO Fallback) ]
```

## Database Schema (13 Core Tables)

1. `users` — Citizen and inspector demo personas.
2. `infrastructure_assets` — Metro entrances, curb ramps, crossings, intersections, bus bays (`POINT` geometry in PostGIS).
3. `pedestrian_segments` — Footpaths, ramps, crossings with width, slope, surface quality, tactile paving, obstructions, provenance, and `is_accessible` (`NULL` = Unknown, never assumed accessible).
4. `accessibility_reports` — Defect reports with AI mode, structured AI JSON, severity, and provenance.
5. `defect_events` — Append-only event history (`reported`, `recurrence_detected`, `repair_completed`, `verification_logged`).
6. `evidence_images` — Uploaded defect, before, and after images plus raw AI outputs.
7. `failure_relationships` — Directed links between related reports (`recurrence_after_repair`, `spatial_cluster`).
8. `root_cause_hypotheses` — Candidate systemic causes with confidence and inspector validation workflow.
9. `repair_interventions` — Physical/temporary/structural interventions recorded by crews.
10. `verification_events` — Before/after evidence comparisons and human verification outcomes.
11. `accessibility_debt_history` — Timestamped Debt Index snapshots across all 4 mobility groups.
12. `preventive_recommendations` — Structural design recommendations backed by historical evidence.
13. `audit_logs` — Immutable action trail across the platform.

## Accessibility Debt Index (Proposed Project Metric)

$$\text{Accessibility Debt} = \sum \left(\text{Severity} \times \text{Duration} \times \text{Mobility Impact} \times \text{Evidence Confidence} \times \text{Recurrence Multiplier}\right)$$

- Normalized onto a `0–100` dashboard scale per mobility group (`Wheelchair users`, `Blind and low-vision pedestrians`, `Elderly pedestrians`, `General pedestrians`).
- Weights are configurable in real time and clearly labelled as an experimental hackathon concept metric rather than an official civic or government standard.
- All simulated complaints, review workflows, and sandbox notifications use `riteshdadashinde472@gmail.com` and never contact or file reports with any external authority.
