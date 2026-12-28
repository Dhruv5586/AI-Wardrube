from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Integer, String
from .database import Base


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False, index=True)
    colour = Column(String, nullable=False, index=True)
    pattern = Column(String, nullable=True)
    season = Column(String, nullable=False, default="all")
    formality = Column(String, nullable=False, default="casual")
    image_path = Column(String, nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class Profile(Base):
    __tablename__ = "profile"

    id = Column(Integer, primary_key=True, default=1)
    skin_tone = Column(String, nullable=True)
    undertone = Column(String, nullable=True)
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
