from datetime import datetime
from enum import Enum
from typing import Optional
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
    pattern: Optional[str] = None
    season: SeasonEnum
    formality: FormalityEnum


class ItemAnalysisOut(BaseModel):
    name: str
    detected_category: DetectedCategoryEnum
    category_match: bool
    colour: str
    pattern: Optional[str] = None
    season: SeasonEnum
    formality: FormalityEnum
