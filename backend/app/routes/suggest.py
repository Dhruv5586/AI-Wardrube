from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Item
from ..schemas import SuggestRequest, SuggestResponse
from ..services.outfit_suggester import suggest_outfits

router = APIRouter(prefix="/suggest", tags=["suggest"])


@router.post("", response_model=SuggestResponse)
def create_suggestions(payload: SuggestRequest, db: Session = Depends(get_db)):
    items = db.query(Item).all()
    return suggest_outfits(
        items=items,
        occasion=payload.occasion,
        season=payload.season,
    )
