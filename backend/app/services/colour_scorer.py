import json
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from ..schemas import ItemOut

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "undertone_colours.json"
NEAR_FACE_CATEGORIES = {"top", "dress", "outerwear"}


def _load_colour_config() -> dict:
    with DATA_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def _is_hoodie_like(name: str) -> bool:
    lower = (name or "").lower()
    return any(w in lower for w in ("hoodie", "sweatshirt", "sweater")) and not any(
        w in lower for w in ("jacket", "coat", "blazer")
    )


def _effective_cat(item: ItemOut) -> str:
    cat = item.category.value if hasattr(item.category, "value") else str(item.category)
    if cat == "outerwear" and _is_hoodie_like(item.name):
        return "top"
    return cat


def classify_colour_for_undertone(
    colour: str,
    undertone: str,
    config: Optional[dict] = None,
) -> Tuple[str, float]:
    """Return (tier, points) where tier is 'great' (3.0), 'neutral' (2.0), or 'fair' (1.0).

    Black, white, grey, and navy count as neutral. Unknown colour names map to neutral.
    """
    cfg = config or _load_colour_config()
    clean = (colour or "").strip().lower()
    if not clean:
        return "neutral", 2.0

    neutrals: List[str] = cfg.get("neutrals", [])
    u_cfg: Dict[str, List[str]] = cfg.get("undertones", {}).get(undertone, {})
    great_list = u_cfg.get("great", [])
    fair_list = u_cfg.get("fair", [])

    # Check exact or substring matches (longest match first for phrases like "royal blue")
    for c in sorted(great_list, key=len, reverse=True):
        if c == clean or c in clean:
            return "great", 3.0

    for c in sorted(fair_list, key=len, reverse=True):
        if c == clean or c in clean:
            return "fair", 1.0

    for n in sorted(neutrals, key=len, reverse=True):
        if n == clean or n in clean:
            return "neutral", 2.0

    # Unknown colour names map to neutral
    return "neutral", 2.0


def score_outfit_colours(
    items: List[ItemOut],
    undertone: str,
) -> Tuple[float, str, str]:
    """Score an outfit's colours for a given undertone, weighting near-face items higher."""
    cfg = _load_colour_config()

    weighted_sum = 0.0
    total_weight = 0.0
    near_face_great: List[str] = []
    near_face_neutral: List[str] = []
    near_face_fair: List[str] = []

    for item in items:
        cat = _effective_cat(item)
        near_face = cat in NEAR_FACE_CATEGORIES
        weight = 3.0 if near_face else 1.0
        tier, pts = classify_colour_for_undertone(item.colour, undertone, cfg)

        weighted_sum += pts * weight
        total_weight += weight

        if near_face:
            label = f"{item.colour} {cat}"
            if tier == "great":
                near_face_great.append(label)
            elif tier == "fair":
                near_face_fair.append(label)
            else:
                near_face_neutral.append(label)

    score = round(weighted_sum / total_weight, 2) if total_weight > 0 else 2.0

    if score >= 2.45:
        match_label = "Great"
    elif score >= 1.80:
        match_label = "Good"
    else:
        match_label = "Fair"

    if near_face_great:
        reason = (
            f"{', '.join(near_face_great).capitalize()} near your face "
            f"flatters a {undertone} undertone."
        )
    elif near_face_neutral and not near_face_fair:
        reason = (
            f"Neutral tones ({', '.join(near_face_neutral)}) near your face "
            f"pair cleanly with a {undertone} undertone."
        )
    elif near_face_fair:
        reason = (
            f"{', '.join(near_face_fair).capitalize()} near your face leans away from "
            f"typical {undertone} tones, balanced by the rest of the outfit."
        )
    else:
        reason = f"Balanced colour pairing for a {undertone} undertone."

    return score, match_label, reason
