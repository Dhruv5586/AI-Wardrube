from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .database import Base, SessionLocal, UPLOAD_DIR, engine
from .models import Item
from .routes.items import router as items_router
from .routes.profile import router as profile_router
from .routes.suggest import router as suggest_router
from .services.outfit_suggester import is_hoodie_like_top

Base.metadata.create_all(bind=engine)


def _migrate_hoodies_to_top() -> None:
    db = SessionLocal()
    try:
        outerwear_items = db.query(Item).filter(Item.category == "outerwear").all()
        changed = False
        for item in outerwear_items:
            if is_hoodie_like_top(item.name):
                item.category = "top"
                changed = True
        if changed:
            db.commit()
    finally:
        db.close()


_migrate_hoodies_to_top()

app = FastAPI(title="AI Wardrobe API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
app.include_router(items_router)
app.include_router(suggest_router)
app.include_router(profile_router)


@app.get("/health")
def health_check():
    return {"status": "ok"}
