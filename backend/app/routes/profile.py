from datetime import datetime, timezone
from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Profile, User
from ..schemas import ProfileIn, ProfileOut, SkinToneDetectOut
from ..services.auth_service import get_current_user
from ..services.skin_tone_detector import detect_skin_tone_from_bytes

router = APIRouter(prefix="/profile", tags=["profile"])

ALLOWED_FACE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MIME_BY_EXT = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


@router.get("", response_model=ProfileOut)
def get_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    if not profile:
        return ProfileOut(skin_tone=None, undertone=None, updated_at=None)
    return profile


@router.put("", response_model=ProfileOut)
def update_profile(
    payload: ProfileIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    if not profile:
        profile = Profile(user_id=current_user.id)
        db.add(profile)

    profile.skin_tone = payload.skin_tone.value if payload.skin_tone else None
    profile.undertone = payload.undertone.value if payload.undertone else None
    profile.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(profile)
    return profile


@router.post("/detect-skin-tone", response_model=SkinToneDetectOut)
async def detect_skin_tone(
    photo: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    ext = Path(photo.filename or "").suffix.lower()
    if ext not in ALLOWED_FACE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Please upload a JPG, PNG, or WEBP photo.",
        )

    image_bytes = await photo.read()
    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded photo is empty.",
        )

    mime_type = photo.content_type
    if not mime_type or not mime_type.startswith("image/"):
        mime_type = MIME_BY_EXT.get(ext, "image/jpeg")

    # Never store or log the photo; analyze in memory only
    return detect_skin_tone_from_bytes(image_bytes=image_bytes, mime_type=mime_type)
