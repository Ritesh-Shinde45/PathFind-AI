"""Gemini Vision integration using the official Google Gen AI SDK, with explicit DEMO MODE fallback."""

import io
import json
import logging
from pathlib import Path
from typing import Any, Dict, Optional

from PIL import Image, UnidentifiedImageError

from app.config import get_settings
from app.schemas import (
    BeforeAfterComparisonResult,
    GeminiDefectAnalysis,
    VerificationOutcome,
)

logger = logging.getLogger(__name__)

MOBILITY_GROUPS = [
    "Wheelchair users",
    "Blind and low-vision pedestrians",
    "Elderly pedestrians",
    "General pedestrians",
]

ANALYSIS_SYSTEM_PROMPT = """You are an accessibility infrastructure audit assistant for PathFind AI.
Analyze the uploaded street/pedestrian infrastructure photograph carefully and return ONLY valid JSON matching the schema.

STRICT EVIDENCE RULES:
1. Separate directly visible facts (observed_facts) from possible hypotheses (possible_root_causes).
2. NEVER claim that a single photograph proves a root cause. Phrase possible_root_causes as hypotheses requiring field verification.
3. Include realistic confidence (0.0 to 1.0) and explicit evidence_limitations (e.g., camera angle, lighting, occlusion, inability to measure slope or sub-surface condition from a 2D photo).
4. If the image is blurry, dark, non-infrastructure, or unclear, set defect_category to "insufficient_evidence", confidence <= 0.35, and explain why in evidence_limitations.
5. For affected_mobility_groups, ONLY use values from:
   - "Wheelchair users"
   - "Blind and low-vision pedestrians"
   - "Elderly pedestrians"
   - "General pedestrians"
6. Never assume surrounding areas are accessible if they are outside the frame.
"""

COMPARE_SYSTEM_PROMPT = """You are an accessibility repair verification assistant for PathFind AI.
Compare the BEFORE photograph and AFTER photograph of a pedestrian accessibility issue.

STRICT RULES:
1. List directly observed visual facts in the BEFORE image and the AFTER image separately.
2. NEVER treat visual similarity or a cleared surface alone as conclusive proof of permanent repair.
3. Always require human inspector confirmation.
4. Choose suggested_outcome from:
   - "repair_verified" (only if the defect visibly appears resolved in frame, still flagged for human sign-off)
   - "repair_incomplete"
   - "problem_still_exists"
   - "problem_returned"
   - "human_inspection_required"
5. Explicitly note evidence_limitations (e.g., different camera angles, temporary clearance vs structural fix, unmeasured slope/tactile alignment).
"""


def _read_image_bytes(file_path: Path) -> tuple[bytes, str, int, int]:
    data = file_path.read_bytes()
    try:
        with Image.open(io.BytesIO(data)) as img:
            width, height = img.size
            fmt = (img.format or "JPEG").lower()
            mime = f"image/{'jpeg' if fmt == 'jpg' else fmt}"
            return data, mime, width, height
    except UnidentifiedImageError as exc:
        raise ValueError("Uploaded file is not a valid readable image.") from exc


def _deterministic_demo_analysis(
    filename: str,
    context_hint: str,
    width: int,
    height: int,
) -> GeminiDefectAnalysis:
    """Explicitly labelled deterministic DEMO MODE analysis when GEMINI_API_KEY is absent."""
    hint = f"{filename} {context_hint}".lower()

    if "unclear" in hint or "blur" in hint or width < 80 or height < 80:
        return GeminiDefectAnalysis(
            defect_category="insufficient_evidence",
            observed_facts=[
                f"Image resolution is {width}x{height}px; visual detail is insufficient to confirm infrastructure boundaries.",
                "Surface markings and curb transition geometry cannot be reliably verified from this frame.",
            ],
            severity="low",
            affected_mobility_groups=["General pedestrians"],
            temporary_or_permanent="unknown",
            confidence=0.28,
            possible_root_causes=[
                "Insufficient visual clarity prevents formulating reliable infrastructure root-cause hypotheses."
            ],
            recommended_inspection=[
                "Capture a well-lit wider-angle photograph showing the full curb ramp, footpath edge, and adjacent roadway.",
                "Conduct on-site physical measurement before logging an accessibility status change.",
            ],
            evidence_limitations=[
                "DEMO MODE deterministic output (GEMINI_API_KEY not configured).",
                "Image clarity/framing is insufficient for automated defect classification.",
            ],
        )

    if "tactile" in hint or "blind" in hint or "paving" in hint:
        return GeminiDefectAnalysis(
            defect_category="broken_or_discontinuous_tactile_paving",
            observed_facts=[
                "Visual indicators of missing or broken tactile ground surface indicator (TGSI) tiles along the pedestrian corridor.",
                "Uneven surface joint visible along the primary walking line near the station approach.",
            ],
            severity="high",
            affected_mobility_groups=[
                "Blind and low-vision pedestrians",
                "Elderly pedestrians",
                "General pedestrians",
            ],
            temporary_or_permanent="permanent",
            confidence=0.81,
            possible_root_causes=[
                "Utility trenching or cable work without tactile tile restoration (hypothesis)",
                "Sub-base settlement or weather-related tile adhesive failure (hypothesis)",
                "Lack of post-work accessibility compliance inspection (hypothesis)",
            ],
            recommended_inspection=[
                "Measure length of missing tactile strip and verify alignment with nearest pedestrian crossing.",
                "Check slip resistance and tripping lip height (>5mm vertical discontinuity).",
            ],
            evidence_limitations=[
                "DEMO MODE deterministic output (GEMINI_API_KEY not configured).",
                "Sub-surface stability and full corridor continuity outside camera frame cannot be determined from a single image.",
            ],
        )

    if "footpath" in hint or "pothole" in hint or "broken" in hint or "surface" in hint:
        return GeminiDefectAnalysis(
            defect_category="damaged_or_uneven_footpath_surface",
            observed_facts=[
                "Visible surface discontinuity and broken paving blocks along the pedestrian footpath.",
                "Effective unobstructed level width appears reduced around the damaged section.",
            ],
            severity="high",
            affected_mobility_groups=[
                "Wheelchair users",
                "Elderly pedestrians",
                "Blind and low-vision pedestrians",
                "General pedestrians",
            ],
            temporary_or_permanent="permanent",
            confidence=0.79,
            possible_root_causes=[
                "Heavy vehicle mounting onto footpath edge due to missing curb protection (hypothesis)",
                "Stormwater drainage erosion beneath paver bedding layer (hypothesis)",
                "Unremediated civic utility excavation (hypothesis)",
            ],
            recommended_inspection=[
                "Measure remaining clear path width (target >= 1.8m) and vertical step height.",
                "Inspect adjacent drainage inlet and curb integrity.",
            ],
            evidence_limitations=[
                "DEMO MODE deterministic output (GEMINI_API_KEY not configured).",
                "Exact slope percentage and load-bearing sub-base damage cannot be measured from a 2D photograph.",
            ],
        )

    if "clear" in hint or "after" in hint or "fixed" in hint or "repaired" in hint:
        return GeminiDefectAnalysis(
            defect_category="clear_ramp_observed_requires_verification",
            observed_facts=[
                "No parked two-wheelers or movable obstructions visible directly on the foreground curb ramp surface.",
                "Transition apron between footpath and carriageway appears visually unobstructed in the captured frame.",
            ],
            severity="low",
            affected_mobility_groups=["Wheelchair users", "Elderly pedestrians"],
            temporary_or_permanent="temporary",
            confidence=0.74,
            possible_root_causes=[
                "Temporary vehicle removal or enforcement sweep without physical barrier installation (hypothesis)",
                "Off-peak parking lull at the time the photograph was taken (hypothesis)",
            ],
            recommended_inspection=[
                "Confirm whether physical bollards or no-parking markings were installed to prevent recurrence.",
                "Measure ramp gradient (<= 1:12 recommended) and flare slopes on site.",
            ],
            evidence_limitations=[
                "DEMO MODE deterministic output (GEMINI_API_KEY not configured).",
                "A clear single-moment photograph does not prove the obstruction will not return or verify ramp slope compliance.",
            ],
        )

    # Default flagship Pune Metro Civil Court demo scenario: blocked wheelchair ramp
    return GeminiDefectAnalysis(
        defect_category="blocked_wheelchair_ramp",
        observed_facts=[
            "Parked two-wheeler(s) or movable obstruction positioned across the curb ramp flare and landing zone.",
            "Direct wheelchair passage from the Metro station footpath to the street crossing is visually obstructed.",
            "Tactile approach near the ramp landing appears partially covered by the obstruction.",
        ],
        severity="critical",
        affected_mobility_groups=[
            "Wheelchair users",
            "Elderly pedestrians",
            "Blind and low-vision pedestrians",
            "General pedestrians",
        ],
        temporary_or_permanent="temporary",
        confidence=0.87,
        possible_root_causes=[
            "Two-wheeler parking encroachment near station entry due to high demand (hypothesis)",
            "Lack of physical separation (bollards/kerb buffers) between parking bay and pedestrian ramp (hypothesis)",
            "Poor ramp placement directly adjacent to informal pickup/drop-off zone (hypothesis)",
            "Inadequate peak-hour enforcement and unclear no-parking signage (hypothesis)",
        ],
        recommended_inspection=[
            "Inspect surrounding 25m curb zone for informal two-wheeler parking patterns during peak Metro hours.",
            "Verify ramp gradient, landing clearance (1.5m x 1.5m), and feasibility of protective bollards.",
            "Check historical reports at this entrance to determine whether obstruction is chronic/recurring.",
        ],
        evidence_limitations=[
            "DEMO MODE deterministic output (GEMINI_API_KEY not configured).",
            "Single photograph captures one point in time; duration of obstruction and ramp slope cannot be measured from this image alone.",
            "Parking authorization signage outside the camera frame is not visible.",
        ],
    )


def analyze_infrastructure_image(
    file_path: Path,
    original_filename: str,
    context_hint: str = "",
) -> Dict[str, Any]:
    """Analyze an accessibility image via Google Gemini API or explicit DEMO MODE."""
    settings = get_settings()
    image_bytes, mime_type, width, height = _read_image_bytes(file_path)

    if settings.ai_demo_mode:
        analysis = _deterministic_demo_analysis(
            filename=original_filename,
            context_hint=context_hint,
            width=width,
            height=height,
        )
        return {
            "ai_mode": "demo_mode",
            "model_used": "deterministic-demo-vision-v1",
            "demo_mode_notice": (
                "DEMO MODE ACTIVE: GEMINI_API_KEY is not configured. "
                "Output below is deterministic synthetic demo analysis, not live Google Gemini inference."
            ),
            "analysis": analysis,
        }

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(timeout=25000),
        )
        prompt = (
            f"Context from reporter (unverified): {context_hint or 'Pedestrian accessibility inspection'}.\n"
            f"Image dimensions: {width}x{height}.\n"
            "Inspect the image and return structured accessibility defect analysis JSON."
        )

        candidates = []
        for m in [
            "gemini-3.1-flash-lite",
            settings.gemini_model,
            "gemini-3.8-flash",
            "gemini-3.7-flash",
            "gemini-3.6-flash",
            "gemini-3.5-flash",
            "gemini-3.5-flash-lite",
        ]:
            if m and m not in candidates:
                candidates.append(m)

        last_exc: Optional[Exception] = None
        response = None
        used_model = settings.gemini_model
        for model_name in candidates:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=[
                        types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                        prompt,
                    ],
                    config=types.GenerateContentConfig(
                        system_instruction=ANALYSIS_SYSTEM_PROMPT,
                        response_mime_type="application/json",
                        response_schema=GeminiDefectAnalysis,
                        temperature=0.2,
                    ),
                )
                used_model = model_name
                break
            except Exception as model_exc:
                last_exc = model_exc
                logger.warning("Gemini model %s failed (%s); trying next fallback.", model_name, model_exc)

        if response is None:
            raise last_exc or RuntimeError("All Gemini models failed.")

        raw_text = response.text or "{}"
        parsed = GeminiDefectAnalysis.model_validate_json(raw_text)
        # Filter affected_mobility_groups strictly to allowed canonical categories
        filtered_groups = [g for g in parsed.affected_mobility_groups if g in MOBILITY_GROUPS]
        if not filtered_groups:
            filtered_groups = ["General pedestrians"]
        parsed.affected_mobility_groups = filtered_groups

        return {
            "ai_mode": "gemini",
            "model_used": used_model,
            "demo_mode_notice": None,
            "analysis": parsed,
        }
    except Exception as exc:
        logger.exception("Gemini Vision API call failed; returning explicit fallback notice: %s", exc)
        analysis = _deterministic_demo_analysis(
            filename=original_filename,
            context_hint=context_hint,
            width=width,
            height=height,
        )
        analysis.evidence_limitations.insert(
            0, f"Live Gemini API call failed ({type(exc).__name__}); explicit fallback used."
        )
        return {
            "ai_mode": "demo_mode",
            "model_used": "deterministic-fallback-after-api-error",
            "demo_mode_notice": (
                f"DEMO FALLBACK ACTIVE: Live Gemini call failed ({type(exc).__name__}). "
                "Displaying deterministic demo analysis instead."
            ),
            "analysis": analysis,
        }


def compare_before_after_images(
    before_path: Optional[Path],
    after_path: Optional[Path],
    context_notes: str = "",
) -> BeforeAfterComparisonResult:
    """Compare before-and-after repair photos using Gemini Vision or explicit DEMO MODE."""
    settings = get_settings()

    if settings.ai_demo_mode or not before_path or not after_path:
        after_name = after_path.name.lower() if after_path else ""
        hint = f"{after_name} {context_notes}".lower()

        if "returned" in hint or "blocked" in hint or "still" in hint:
            suggested: VerificationOutcome = "problem_returned" if "returned" in hint else "problem_still_exists"
            summary = (
                "Visual obstruction indicators remain present or have reappeared in the after-repair image. "
                "Temporary clearance appears ineffective without physical barrier separation."
            )
            after_facts = [
                "Obstruction or two-wheeler encroachment remains visible near the ramp landing in the follow-up photo.",
                "No permanent physical bollard or curb separation is visible in the frame.",
            ]
            conf = 0.78
        elif "incomplete" in hint or "partial" in hint:
            suggested = "repair_incomplete"
            summary = (
                "Primary obstruction appears partially moved, but surface debris or incomplete curb alignment remains."
            )
            after_facts = [
                "Partial clearance observed, though residual surface unevenness or edge debris remains visible."
            ]
            conf = 0.72
        else:
            suggested = "repair_verified"
            summary = (
                "Before image showed a blocked ramp landing; after image shows the foreground ramp surface "
                "visibly unobstructed. Human field inspection is still required to confirm durability and slope."
            )
            after_facts = [
                "Foreground ramp apron and tactile approach appear clear of parked vehicles in the after photograph.",
                "Pedestrian transition path to carriageway appears visually open at the moment of capture.",
            ]
            conf = 0.79

        return BeforeAfterComparisonResult(
            ai_mode="demo_mode",
            model_used="deterministic-demo-comparator-v1",
            demo_mode_notice=(
                "DEMO MODE ACTIVE: GEMINI_API_KEY not configured or sample pair used. "
                "Comparison is deterministic demo output and never auto-verifies repairs."
            ),
            before_observed_facts=[
                "Before photograph shows accessibility defect / ramp obstruction along pedestrian corridor."
            ],
            after_observed_facts=after_facts,
            visual_change_summary=summary,
            suggested_outcome=suggested,
            confidence=conf,
            evidence_limitations=[
                "Visual clearance at one timestamp does not guarantee non-recurrence.",
                "Slope, width, and tactile tile adhesion require physical on-site verification.",
            ],
            requires_human_confirmation=True,
        )

    try:
        from google import genai
        from google.genai import types

        before_bytes, before_mime, _, _ = _read_image_bytes(before_path)
        after_bytes, after_mime, _, _ = _read_image_bytes(after_path)

        client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(timeout=25000),
        )
        prompt = (
            f"Compare BEFORE image (first) and AFTER image (second).\n"
            f"Inspector context: {context_notes or 'Repair verification check'}.\n"
            "Return JSON matching BeforeAfterComparisonResult."
        )
        cmp_candidates = []
        for m in ["gemini-3.1-flash-lite", settings.gemini_model, "gemini-3.8-flash", "gemini-3.5-flash"]:
            if m and m not in cmp_candidates:
                cmp_candidates.append(m)

        response = None
        used_model = settings.gemini_model
        last_exc: Optional[Exception] = None
        for model_name in cmp_candidates:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=[
                        types.Part.from_bytes(data=before_bytes, mime_type=before_mime),
                        types.Part.from_bytes(data=after_bytes, mime_type=after_mime),
                        prompt,
                    ],
                    config=types.GenerateContentConfig(
                        system_instruction=COMPARE_SYSTEM_PROMPT,
                        response_mime_type="application/json",
                        response_schema=BeforeAfterComparisonResult,
                        temperature=0.2,
                    ),
                )
                used_model = model_name
                break
            except Exception as model_exc:
                last_exc = model_exc
                logger.warning("Gemini compare model %s failed: %s", model_name, model_exc)

        if response is None:
            raise last_exc or RuntimeError("All Gemini comparison models failed.")

        parsed = BeforeAfterComparisonResult.model_validate_json(response.text or "{}")
        parsed.ai_mode = "gemini"
        parsed.model_used = used_model
        parsed.demo_mode_notice = None
        parsed.requires_human_confirmation = True
        return parsed
    except Exception as exc:
        logger.exception("Gemini before/after comparison failed: %s", exc)
        return BeforeAfterComparisonResult(
            ai_mode="demo_mode",
            model_used="deterministic-fallback-after-api-error",
            demo_mode_notice=f"DEMO FALLBACK ACTIVE: Gemini comparison failed ({type(exc).__name__}).",
            before_observed_facts=["Before image uploaded and preserved."],
            after_observed_facts=["After image uploaded and preserved; automated comparison unavailable."],
            visual_change_summary="Human inspection required due to AI comparison fallback.",
            suggested_outcome="human_inspection_required",
            confidence=0.35,
            evidence_limitations=["Gemini API unavailable; manual visual comparison required."],
            requires_human_confirmation=True,
        )
