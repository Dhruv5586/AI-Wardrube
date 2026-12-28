import os
from pathlib import Path
from typing import Optional
from dotenv import load_dotenv
from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import ValidationError

from ..schemas import (
    CategoryEnum,
    DetectedCategoryEnum,
    GeminiAnalysisSchema,
    ItemAnalysisOut,
)

ENV_PATH = Path(__file__).resolve().parent.parent.parent / ".env"

DETECTION_PROMPT = """Analyze this image for a personal digital wardrobe app.
Detect what item is shown strictly from the image itself.
Return a single JSON object with:
- detected_category: one of [top, bottom, dress, outerwear, shoes, sunglasses, accessory, not_wardrobe_item].
  IMPORTANT: Classify hoodies, sweatshirts, and sweaters as "top" (NOT "outerwear"). Keep jackets, coats, and blazers as "outerwear".
  Use "not_wardrobe_item" if the image does NOT show clothing, footwear, sunglasses, or a fashion accessory (for example: a car, food, landscape, electronics, pet, document, etc.).
- name: concise descriptive item name (2 to 5 words, e.g. "Ivory Linen Shirt", or "Non-wardrobe item" if not_wardrobe_item)
- colour: primary visible colour (1 to 2 words, e.g. "Ivory", "Navy Blue")
- secondary_colour: secondary visible colour if present (1 to 2 words), or null if single-colour
- pattern: pattern if visible (e.g. "Solid", "Striped", "Floral", "Checked"), or null if unclear
- season: best matching season from [summer, monsoon, winter, all]
- formality: best matching formality from [casual, smart, formal, festive]
- occasions: list of 1 to 3 suitable occasions chosen ONLY from [college, casual outing, interview, party, festival or wedding] (empty list [] if not_wardrobe_item)
- photo_quality: short rating and note on lighting/clarity (e.g. "Good — clear lighting and full item visible")
- style_tip: one concise styling tip for wearing this item (or a brief note if not_wardrobe_item)
Use only the allowed enum values."""


def analyze_item_image(
    image_bytes: bytes,
    mime_type: str,
    category: Optional[CategoryEnum] = None,
) -> ItemAnalysisOut:
    load_dotenv(dotenv_path=ENV_PATH, override=True)

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = (
        os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
        or "gemini-3.5-flash-lite"
    )

    if not api_key or api_key == "your_gemini_api_key_here":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GEMINI_API_KEY is not configured in backend/.env.",
        )

    client = genai.Client(api_key=api_key)

    try:
        response = client.models.generate_content(
            model=model_name,
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                DETECTION_PROMPT,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=GeminiAnalysisSchema,
                temperature=0.2,
            ),
        )
    except genai_errors.APIError as exc:
        code = getattr(exc, "code", None)
        msg = str(exc)
        if code == 429 or "RESOURCE_EXHAUSTED" in msg or "quota" in msg.lower():
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Gemini API rate limit or quota reached. Please try again later.",
            )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini AI request failed: {msg}",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI tagging failed: {exc}",
        )

    raw_text = (response.text or "").strip()
    if not raw_text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini returned an empty response.",
        )

    try:
        parsed = GeminiAnalysisSchema.model_validate_json(raw_text)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini returned invalid tag structure: {exc}",
        )

    # Ensure hoodies, sweatshirts, and sweaters are always classified as "top"
    name_lower = parsed.name.lower()
    if (
        parsed.detected_category == DetectedCategoryEnum.outerwear
        and any(w in name_lower for w in ("hoodie", "sweatshirt", "sweater"))
        and not any(w in name_lower for w in ("jacket", "coat", "blazer"))
    ):
        parsed.detected_category = DetectedCategoryEnum.top

    category_match: Optional[bool] = None
    if category is not None:
        category_match = parsed.detected_category.value == category.value

    occasions = (
        []
        if parsed.detected_category == DetectedCategoryEnum.not_wardrobe_item
        else parsed.occasions
    )

    return ItemAnalysisOut(
        name=parsed.name,
        detected_category=parsed.detected_category,
        category_match=category_match,
        colour=parsed.colour,
        secondary_colour=parsed.secondary_colour,
        pattern=parsed.pattern,
        season=parsed.season,
        formality=parsed.formality,
        occasions=occasions,
        photo_quality=parsed.photo_quality,
        style_tip=parsed.style_tip,
    )
