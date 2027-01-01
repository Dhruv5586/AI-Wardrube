import json
from pathlib import Path
import shutil
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..database import UPLOAD_DIR, get_db
from ..models import Item, User
from ..schemas import CategoryEnum, FormalityEnum, ItemAnalysisOut, ItemOut, SeasonEnum
from ..services.ai_tagging import analyze_item_image
from ..services.auth_service import get_current_user

router = APIRouter(prefix="/items", tags=["items"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
MIME_BY_EXT = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".avif": "image/avif",
}


def _save_upload(photo: UploadFile) -> str:
    ext = Path(photo.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported image format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = UPLOAD_DIR / filename
    with dest.open("wb") as buffer:
        shutil.copyfileobj(photo.file, buffer)
    return f"/uploads/{filename}"


def _delete_upload_file(image_path: str) -> None:
    if not image_path:
        return
    filename = Path(image_path).name
    target = UPLOAD_DIR / filename
    if target.is_file():
        target.unlink()


@router.post("", response_model=ItemOut, status_code=status.HTTP_201_CREATED)
def create_item(
    name: str = Form(...),
    category: CategoryEnum = Form(...),
    colour: str = Form(...),
    pattern: Optional[str] = Form(None),
    season: SeasonEnum = Form(SeasonEnum.all),
    formality: FormalityEnum = Form(FormalityEnum.casual),
    photo: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    clean_name = name.strip()
    clean_colour = colour.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Name is required.")
    if not clean_colour:
        raise HTTPException(status_code=400, detail="Colour is required.")

    image_path = _save_upload(photo)
    clean_pattern = pattern.strip() if pattern and pattern.strip() else None

    item = Item(
        user_id=current_user.id,
        name=clean_name,
        category=category.value,
        colour=clean_colour,
        pattern=clean_pattern,
        season=season.value,
        formality=formality.value,
        image_path=image_path,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.post("/analyze", response_model=ItemAnalysisOut)
async def analyze_item_photo(
    photo: UploadFile = File(...),
    category: Optional[CategoryEnum] = Form(None),
    current_user: User = Depends(get_current_user),
):
    ext = Path(photo.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported image format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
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

    return analyze_item_image(
        image_bytes=image_bytes,
        mime_type=mime_type,
        category=category,
    )


@router.post("/bulk", response_model=List[ItemOut], status_code=status.HTTP_201_CREATED)
def create_items_bulk(
    items_json: str = Form(...),
    photos: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        metadata_list = json.loads(items_json)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid items_json payload.")

    if not isinstance(metadata_list, list) or len(metadata_list) == 0:
        raise HTTPException(status_code=400, detail="At least one item is required.")
    if len(metadata_list) != len(photos):
        raise HTTPException(
            status_code=400,
            detail="Number of photos must match number of item metadata entries.",
        )

    created_items: List[Item] = []
    saved_paths: List[str] = []

    try:
        for idx, (meta, photo) in enumerate(zip(metadata_list, photos)):
            clean_name = str(meta.get("name", "")).strip()
            clean_colour = str(meta.get("colour", "")).strip()
            if not clean_name:
                raise HTTPException(status_code=400, detail=f"Item #{idx + 1}: Name is required.")
            if not clean_colour:
                raise HTTPException(status_code=400, detail=f"Item #{idx + 1}: Colour is required.")

            try:
                category = CategoryEnum(str(meta.get("category", "top")).strip().lower())
                season = SeasonEnum(str(meta.get("season", "all")).strip().lower())
                formality = FormalityEnum(str(meta.get("formality", "casual")).strip().lower())
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=f"Item #{idx + 1}: {exc}")

            raw_pattern = meta.get("pattern")
            clean_pattern = str(raw_pattern).strip() if raw_pattern and str(raw_pattern).strip() else None

            image_path = _save_upload(photo)
            saved_paths.append(image_path)

            item = Item(
                user_id=current_user.id,
                name=clean_name,
                category=category.value,
                colour=clean_colour,
                pattern=clean_pattern,
                season=season.value,
                formality=formality.value,
                image_path=image_path,
            )
            db.add(item)
            created_items.append(item)

        db.commit()
        for item in created_items:
            db.refresh(item)
        return created_items
    except Exception:
        db.rollback()
        for path in saved_paths:
            _delete_upload_file(path)
        raise


@router.get("", response_model=List[ItemOut])
def list_items(
    category: Optional[str] = Query(None),
    colour: Optional[str] = Query(None),
    season: Optional[str] = Query(None),
    formality: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Item).filter(Item.user_id == current_user.id)

    if category and category.strip():
        query = query.filter(Item.category == category.strip().lower())
    if colour and colour.strip():
        query = query.filter(Item.colour.ilike(f"%{colour.strip()}%"))
    if season and season.strip():
        query = query.filter(Item.season == season.strip().lower())
    if formality and formality.strip():
        query = query.filter(Item.formality == formality.strip().lower())
    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Item.name.ilike(term),
                Item.colour.ilike(term),
                Item.pattern.ilike(term),
                Item.category.ilike(term),
            )
        )

    return query.order_by(Item.created_at.desc(), Item.id.desc()).all()


@router.get("/{item_id}", response_model=ItemOut)
def get_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = (
        db.query(Item)
        .filter(Item.id == item_id, Item.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found.")
    return item


@router.patch("/{item_id}", response_model=ItemOut)
def update_item(
    item_id: int,
    name: Optional[str] = Form(None),
    category: Optional[CategoryEnum] = Form(None),
    colour: Optional[str] = Form(None),
    pattern: Optional[str] = Form(None),
    season: Optional[SeasonEnum] = Form(None),
    formality: Optional[FormalityEnum] = Form(None),
    photo: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = (
        db.query(Item)
        .filter(Item.id == item_id, Item.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found.")

    if name is not None:
        clean_name = name.strip()
        if not clean_name:
            raise HTTPException(status_code=400, detail="Name cannot be empty.")
        item.name = clean_name
    if category is not None:
        item.category = category.value
    if colour is not None:
        clean_colour = colour.strip()
        if not clean_colour:
            raise HTTPException(status_code=400, detail="Colour cannot be empty.")
        item.colour = clean_colour
    if pattern is not None:
        item.pattern = pattern.strip() if pattern.strip() else None
    if season is not None:
        item.season = season.value
    if formality is not None:
        item.formality = formality.value

    if photo is not None and photo.filename:
        old_path = item.image_path
        item.image_path = _save_upload(photo)
        _delete_upload_file(old_path)

    db.commit()
    db.refresh(item)
    return item


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = (
        db.query(Item)
        .filter(Item.id == item_id, Item.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found.")

    image_path = item.image_path
    db.delete(item)
    db.commit()
    _delete_upload_file(image_path)
    return None
