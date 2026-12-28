import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import ValidationError

from ..schemas import (
    FaceDetectStatusEnum,
    GeminiSkinToneSchema,
    SkinToneDetectOut,
)

ENV_PATH = Path(__file__).resolve().parent.parent.parent / ".env"

SKIN_TONE_PROMPT = """Analyze this photo strictly to estimate skin tone and undertone of ONE visible person's face.
Privacy rules:
- Do NOT identify the person.
- Do NOT guess name, age, gender, ethnicity, or anything else.

Quality & face checks:
- If there is NO human face clearly visible, return status="no_face" and a short message asking for another photo.
- If there are MULTIPLE faces visible, return status="multiple_faces" and a short message asking for a photo of one person.
- If lighting is too dark, overexposed, or heavily tinted/filtered to judge skin tone reliably, return status="bad_lighting" and a short message asking for another photo in natural light.

If one face is clearly visible in usable lighting, return status="ok" with:
- skin_tone: one of [fair, light, medium, tan, deep]
- undertone: one of [warm, cool, neutral]
- confidence: one of [low, medium, high]
Use only the allowed enum values."""


def detect_skin_tone_from_bytes(
    image_bytes: bytes,
    mime_type: str,
) -> SkinToneDetectOut:
    """Analyze skin tone & undertone in memory without storing or logging the photo."""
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
                SKIN_TONE_PROMPT,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=GeminiSkinToneSchema,
                temperature=0.1,
            ),
        )
    except genai_errors.APIError as exc:
        code = getattr(exc, "code", None)
        msg = str(exc)
        if code == 429 or "RESOURCE_EXHAUSTED" in msg or "quota" in msg.lower():
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Gemini API rate limit or quota reached. Please try again later or choose manually.",
            )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini AI request failed: {msg}",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Skin tone detection failed: {exc}",
        )

    raw_text = (response.text or "").strip()
    if not raw_text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini returned an empty response. Please choose manually or try another photo.",
        )

    try:
        parsed = GeminiSkinToneSchema.model_validate_json(raw_text)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Invalid AI response structure: {exc}",
        )

    if parsed.status != FaceDetectStatusEnum.ok:
        default_msgs = {
            FaceDetectStatusEnum.no_face: "No face detected. Please upload another photo showing one person's face.",
            FaceDetectStatusEnum.multiple_faces: "Several faces detected. Please upload a photo of only one person's face.",
            FaceDetectStatusEnum.bad_lighting: "Lighting is not clear enough. Please upload another photo in natural light.",
        }
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=parsed.message or default_msgs[parsed.status],
        )

    if not parsed.skin_tone or not parsed.undertone or not parsed.confidence:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not determine skin tone from this photo. Please try another photo or choose manually.",
        )

    return SkinToneDetectOut(
        skin_tone=parsed.skin_tone,
        undertone=parsed.undertone,
        confidence=parsed.confidence,
    )
