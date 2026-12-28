from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


class CategoryEnum(str, Enum):
    top = "top"
    bottom = "bottom"
    dress = "dress"
    outerwear = "outerwear"
    shoes = "shoes"
    sunglasses = "sunglasses"
    accessory = "accessory"


class DetectedCategoryEnum(str, Enum):
    top = "top"
    bottom = "bottom"
    dress = "dress"
    outerwear = "outerwear"
    shoes = "shoes"
    sunglasses = "sunglasses"
    accessory = "accessory"
    not_wardrobe_item = "not_wardrobe_item"


class SeasonEnum(str, Enum):
    summer = "summer"
    monsoon = "monsoon"
    winter = "winter"
    all = "all"


class FormalityEnum(str, Enum):
    casual = "casual"
    smart = "smart"
    formal = "formal"
    festive = "festive"


class ItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: CategoryEnum
    colour: str
    pattern: Optional[str] = None
    season: SeasonEnum
    formality: FormalityEnum
    image_path: str
    created_at: datetime


class GeminiAnalysisSchema(BaseModel):
    name: str
    detected_category: DetectedCategoryEnum
    colour: str
    secondary_colour: Optional[str] = None
    pattern: Optional[str] = None
    season: SeasonEnum
    formality: FormalityEnum
    occasions: List["OccasionEnum"]
    photo_quality: str
    style_tip: str


class ItemAnalysisOut(BaseModel):
    name: str
    detected_category: DetectedCategoryEnum
    category_match: Optional[bool] = None
    colour: str
    secondary_colour: Optional[str] = None
    pattern: Optional[str] = None
    season: SeasonEnum
    formality: FormalityEnum
    occasions: List["OccasionEnum"]
    photo_quality: str
    style_tip: str


class OccasionEnum(str, Enum):
    college = "college"
    casual_outing = "casual outing"
    interview = "interview"
    party = "party"
    festival_or_wedding = "festival or wedding"


class SuggestRequest(BaseModel):
    occasion: OccasionEnum
    season: SeasonEnum = SeasonEnum.all


class GeminiOutfitItem(BaseModel):
    item_ids: List[int]
    reason: str


class GeminiSuggestResponse(BaseModel):
    outfits: List[GeminiOutfitItem]


class OutfitSuggestionOut(BaseModel):
    items: List[ItemOut]
    reason: str


class DoNotWearOut(BaseModel):
    item: ItemOut
    reason: str


class SuggestResponse(BaseModel):
    source: str
    occasion: OccasionEnum
    season: SeasonEnum
    wear_this: List[OutfitSuggestionOut]
    do_not_wear: List[DoNotWearOut]
    missing_categories: List[str]
