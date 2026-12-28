import json
import os
from itertools import product
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from dotenv import load_dotenv
from fastapi import HTTPException, status
from google import genai
from google.genai import types
from pydantic import ValidationError

from ..models import Item
from ..schemas import (
    DoNotWearOut,
    GeminiSuggestResponse,
    ItemOut,
    OccasionEnum,
    OutfitSuggestionOut,
    SeasonEnum,
    SuggestResponse,
)
from .colour_scorer import score_outfit_colours

ENV_PATH = Path(__file__).resolve().parent.parent.parent / ".env"

OCCASION_FORMALITY: Dict[OccasionEnum, List[str]] = {
    OccasionEnum.college: ["casual", "smart"],
    OccasionEnum.casual_outing: ["casual"],
    OccasionEnum.interview: ["formal", "smart"],
    OccasionEnum.party: ["smart", "festive"],
    OccasionEnum.festival_or_wedding: ["festive", "formal"],
}


def is_hoodie_like_top(name: str) -> bool:
    lower = (name or "").lower()
    return any(w in lower for w in ("hoodie", "sweatshirt", "sweater")) and not any(
        w in lower for w in ("jacket", "coat", "blazer")
    )


def effective_category(item: Item) -> str:
    if item.category == "outerwear" and is_hoodie_like_top(item.name):
        return "top"
    return item.category


def find_missing_categories(items: List[Item]) -> List[str]:
    by_cat: Dict[str, List[Item]] = {}
    for item in items:
        by_cat.setdefault(effective_category(item), []).append(item)

    missing: List[str] = []
    has_top = bool(by_cat.get("top"))
    has_bottom = bool(by_cat.get("bottom"))
    has_dress = bool(by_cat.get("dress"))
    has_shoes = bool(by_cat.get("shoes"))

    if not has_dress and not (has_top and has_bottom):
        if not has_top:
            missing.append("top")
        if not has_bottom:
            missing.append("bottom")

    if not has_shoes:
        missing.append("shoes")

    return missing


def validate_outfit_ids(
    item_ids: List[int],
    item_map: Dict[int, Item],
) -> Optional[List[Item]]:
    if not item_ids:
        return None

    # Reject unknown or duplicate IDs
    if len(set(item_ids)) != len(item_ids):
        return None

    selected: List[Item] = []
    counts: Dict[str, int] = {}
    for iid in item_ids:
        item = item_map.get(iid)
        if item is None:
            return None
        selected.append(item)
        cat = effective_category(item)
        counts[cat] = counts.get(cat, 0) + 1

    # Must have exactly 1 shoes
    if counts.get("shoes", 0) != 1:
        return None

    # Must be either (1 top + 1 bottom, 0 dress) OR (1 dress, 0 top, 0 bottom)
    has_top_bottom = (
        counts.get("top", 0) == 1
        and counts.get("bottom", 0) == 1
        and counts.get("dress", 0) == 0
    )
    has_dress = (
        counts.get("dress", 0) == 1
        and counts.get("top", 0) == 0
        and counts.get("bottom", 0) == 0
    )
    if not (has_top_bottom or has_dress):
        return None

    # Optional slots: at most 1 each
    for opt_cat in ("outerwear", "sunglasses", "accessory"):
        if counts.get(opt_cat, 0) > 1:
            return None

    return selected


def build_rule_based_outfits(
    items: List[Item],
    occasion: OccasionEnum,
    season: SeasonEnum,
    limit: int = 3,
    undertone: Optional[str] = None,
) -> List[OutfitSuggestionOut]:
    by_cat: Dict[str, List[Item]] = {}
    for item in items:
        by_cat.setdefault(effective_category(item), []).append(item)

    tops = by_cat.get("top", [])
    bottoms = by_cat.get("bottom", [])
    dresses = by_cat.get("dress", [])
    shoes_list = by_cat.get("shoes", [])
    outerwear_list = by_cat.get("outerwear", [])
    sunglasses_list = by_cat.get("sunglasses", [])
    accessory_list = by_cat.get("accessory", [])

    candidates: List[List[Item]] = []
    for top, bottom, shoes in product(tops, bottoms, shoes_list):
        candidates.append([top, bottom, shoes])
    for dress, shoes in product(dresses, shoes_list):
        candidates.append([dress, shoes])

    outfits: List[OutfitSuggestionOut] = []
    seen_sets: set[Tuple[int, ...]] = set()

    for idx, base in enumerate(candidates):
        combo = list(base)
        if outerwear_list and (season == SeasonEnum.winter or idx % 2 == 0):
            combo.append(outerwear_list[idx % len(outerwear_list)])
        if sunglasses_list and season in (SeasonEnum.summer, SeasonEnum.all):
            combo.append(sunglasses_list[idx % len(sunglasses_list)])
        if accessory_list:
            combo.append(accessory_list[idx % len(accessory_list)])

        key = tuple(sorted(i.id for i in combo))
        if key in seen_sets:
            continue
        seen_sets.add(key)

        core_names = " + ".join(i.name for i in base)
        outfits.append(
            OutfitSuggestionOut(
                items=[ItemOut.model_validate(i) for i in combo],
                reason=f"Rule-based match for {occasion.value} ({season.value}): {core_names}.",
            )
        )
        if not undertone and len(outfits) >= limit:
            break

    if undertone:
        outfits = _apply_colour_scoring(outfits, undertone)[:limit]

    return outfits


def _ask_gemini_for_outfits(
    items: List[Item],
    occasion: OccasionEnum,
    season: SeasonEnum,
) -> Optional[List[OutfitSuggestionOut]]:
    load_dotenv(dotenv_path=ENV_PATH, override=True)
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = (
        os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
        or "gemini-3.5-flash-lite"
    )

    if not api_key or api_key == "your_gemini_api_key_here":
        return None

    item_map = {item.id: item for item in items}
    catalog_payload = [
        {
            "id": item.id,
            "name": item.name,
            "category": effective_category(item),
            "colour": item.colour,
            "pattern": item.pattern,
            "formality": item.formality,
        }
        for item in items
    ]

    prompt = (
        f"You are a personal stylist. Suggest up to 3 different outfits for occasion "
        f"'{occasion.value}' in season '{season.value}' using ONLY the owned items below.\n"
        "Rules:\n"
        "- Each outfit MUST have either (1 top + 1 bottom) OR (1 dress), PLUS 1 shoes.\n"
        "- Optionally include at most 1 outerwear, 1 sunglasses, and 1 accessory.\n"
        "- Use ONLY item ids from the list below. Make the 3 outfits as varied as possible.\n"
        "- Provide a concise one-line reason for each outfit.\n\n"
        f"Owned items JSON:\n{json.dumps(catalog_payload)}"
    )

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=[prompt],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=GeminiSuggestResponse,
                temperature=0.4,
            ),
        )
        raw_text = (response.text or "").strip()
        if not raw_text:
            return None
        parsed = GeminiSuggestResponse.model_validate_json(raw_text)
    except (ValidationError, Exception):
        return None

    valid_outfits: List[OutfitSuggestionOut] = []
    seen_sets: set[Tuple[int, ...]] = set()

    for candidate in parsed.outfits:
        validated_items = validate_outfit_ids(candidate.item_ids, item_map)
        if not validated_items:
            continue
        key = tuple(sorted(i.id for i in validated_items))
        if key in seen_sets:
            continue
        seen_sets.add(key)
        valid_outfits.append(
            OutfitSuggestionOut(
                items=[ItemOut.model_validate(i) for i in validated_items],
                reason=candidate.reason.strip() or f"Styled for {occasion.value}.",
            )
        )
        if len(valid_outfits) >= 3:
            break

    return valid_outfits or None


def _build_do_not_wear(
    items: List[Item],
    occasion: OccasionEnum,
    season: SeasonEnum,
    allowed_formalities: List[str],
) -> Tuple[List[Item], List[DoNotWearOut]]:
    filtered: List[Item] = []
    do_not_wear: List[DoNotWearOut] = []

    for item in items:
        reasons: List[str] = []
        if item.formality not in allowed_formalities:
            reasons.append(
                f"Formality '{item.formality}' does not suit {occasion.value} "
                f"(needs {' or '.join(allowed_formalities)})"
            )
        if season != SeasonEnum.all and item.season not in (season.value, "all"):
            reasons.append(
                f"Season '{item.season}' does not match {season.value}"
            )

        if reasons:
            do_not_wear.append(
                DoNotWearOut(
                    item=ItemOut.model_validate(item),
                    reason="; ".join(reasons),
                )
            )
        else:
            filtered.append(item)

    return filtered, do_not_wear


def _apply_colour_scoring(
    outfits: List[OutfitSuggestionOut],
    undertone: Optional[str],
) -> List[OutfitSuggestionOut]:
    if not undertone:
        return outfits

    scored: List[OutfitSuggestionOut] = []
    for outfit in outfits:
        score, match_label, colour_reason = score_outfit_colours(
            outfit.items, undertone
        )
        scored.append(
            outfit.model_copy(
                update={
                    "colour_score": score,
                    "colour_match": match_label,
                    "colour_reason": colour_reason,
                }
            )
        )

    scored.sort(key=lambda o: o.colour_score or 0.0, reverse=True)
    return scored


def suggest_outfits(
    items: List[Item],
    occasion: OccasionEnum,
    season: SeasonEnum,
    undertone: Optional[str] = None,
) -> SuggestResponse:
    allowed_formalities = OCCASION_FORMALITY[occasion]
    filtered, do_not_wear = _build_do_not_wear(
        items, occasion, season, allowed_formalities
    )

    missing = find_missing_categories(filtered)
    if missing:
        return SuggestResponse(
            source="none",
            occasion=occasion,
            season=season,
            wear_this=[],
            do_not_wear=do_not_wear,
            missing_categories=missing,
        )

    ai_outfits = _ask_gemini_for_outfits(filtered, occasion, season)
    if ai_outfits:
        return SuggestResponse(
            source="ai",
            occasion=occasion,
            season=season,
            wear_this=_apply_colour_scoring(ai_outfits, undertone),
            do_not_wear=do_not_wear,
            missing_categories=[],
        )

    rule_outfits = build_rule_based_outfits(
        filtered, occasion, season, limit=3, undertone=undertone
    )
    return SuggestResponse(
        source="rule_based",
        occasion=occasion,
        season=season,
        wear_this=rule_outfits,
        do_not_wear=do_not_wear,
        missing_categories=[],
    )
