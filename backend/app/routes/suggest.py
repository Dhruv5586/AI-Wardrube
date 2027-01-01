from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Item, Profile, User
from ..schemas import SuggestRequest, SuggestResponse
from ..services.auth_service import get_current_user
from ..services.outfit_suggester import suggest_outfits

router = APIRouter(prefix="/suggest", tags=["suggest"])


@router.post("", response_model=SuggestResponse)
def create_suggestions(
    payload: SuggestRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items = db.query(Item).filter(Item.user_id == current_user.id).all()
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    undertone = profile.undertone if profile else None
    return suggest_outfits(
        items=items,
        occasion=payload.occasion,
        season=payload.season,
        undertone=undertone,
    )
