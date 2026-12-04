# PathFind AI — REST API Reference

Interactive OpenAPI documentation is available at `/docs` (e.g., `https://pathfind-ai-796912237918.asia-south1.run.app/docs`).
All submissions operate strictly inside the hackathon demo sandbox (routing contact: `riteshdadashinde472@gmail.com`) and never forward complaints to any external authority.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health, DB backend (`postgresql+postgis` or `sqlite_demo_fallback`), AI mode (`gemini` or `demo_mode`), `demo_contact_email`, demo station config |
| `GET` | `/api/map/overview` | All assets, pedestrian segments, and NetworkX breakpoint analysis for Civil Court Metro |
| `GET` | `/api/map/network-analysis` | Compute strict vs. potential reachability, bridges, critical breakpoints, and alternative accessible path |
| `PATCH` | `/api/map/segments/{segment_id}` | Inspector update of segment accessibility & field verification provenance |
| `POST` | `/api/reports/analyze-image` | Upload photo (`multipart/form-data`) for Gemini Vision structured JSON analysis (or labelled `DEMO MODE`) |
| `GET` | `/api/reports` | List accessibility reports with event and image history |
| `POST` | `/api/reports` | Submit structured defect report; runs spatial/temporal Failure Genealogy linking, Debt snapshot, and Preventive Engine |
| `GET` | `/api/genealogy` | Retrieve NetworkX failure genealogy graph, timeline, recurrence metrics, and root-cause hypotheses |
| `PATCH` | `/api/genealogy/hypotheses/{id}` | Human inspector validation (`validated`, `needs_field_study`, `rejected`) |
| `GET` | `/api/repairs/priorities` | Ranked repair backlog combining Debt, Network Breakpoints, and Recurrence |
| `GET` | `/api/repairs/durability` | Repair durability rate, mean days to recurrence, and full intervention history |
| `POST` | `/api/repairs/interventions` | Record a repair intervention (always transitions report to `repair_pending_verification`) |
| `POST` | `/api/repairs/compare-evidence` | Upload after-repair photo and compare with before evidence (requires human confirmation) |
| `POST` | `/api/repairs/verify` | Record final human verification outcome (`repair_verified`, `repair_incomplete`, `problem_still_exists`, `problem_returned`, `human_inspection_required`) |
| `GET` | `/api/debt` | Explainable Accessibility Debt Index & per-defect factor breakdown with configurable weights |
| `POST` | `/api/debt/recalculate` | Record a timestamped Debt Index snapshot |
| `GET` | `/api/prevention/recommendations` | List or refresh Preventive Design Intelligence recommendations |
| `PATCH` | `/api/prevention/recommendations/{id}` | Update recommendation review status |
| `GET` | `/api/prevention/hotspots` | Spatial hotspots and category/severity/evidence distributions |
| `GET` | `/api/admin/overview` | System counts, uploaded image archive, and audit logs |
| `POST` | `/api/admin/reset-demo` | Reset synthetic Civil Court Metro DEMO DATA |
