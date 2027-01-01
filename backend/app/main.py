from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from .database import Base, SessionLocal, UPLOAD_DIR, engine, get_db
from .models import Item, User
from .routes.auth import router as auth_router
from .routes.items import router as items_router
from .routes.profile import router as profile_router
from .routes.suggest import router as suggest_router
from .services.auth_service import assign_orphan_data_to_user, get_current_user
from .services.outfit_suggester import is_hoodie_like_top

Base.metadata.create_all(bind=engine)


def _migrate_schema_and_data() -> None:
    if engine.dialect.name == "sqlite":
        with engine.begin() as conn:
            item_cols = {
                row[1] for row in conn.execute(text("PRAGMA table_info(items)")).fetchall()
            }
            if "user_id" not in item_cols:
                conn.execute(text("ALTER TABLE items ADD COLUMN user_id INTEGER"))

            prof_cols = {
                row[1] for row in conn.execute(text("PRAGMA table_info(profile)")).fetchall()
            }
            if "user_id" not in prof_cols:
                conn.execute(text("ALTER TABLE profile ADD COLUMN user_id INTEGER"))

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

        first_user = db.query(User).order_by(User.id.asc()).first()
        if first_user:
            assign_orphan_data_to_user(db, first_user.id)
    finally:
        db.close()


_migrate_schema_and_data()

app = FastAPI(title="AI Wardrobe API", version="0.2.0")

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

app.include_router(auth_router)
app.include_router(items_router)
app.include_router(suggest_router)
app.include_router(profile_router)


@app.get("/uploads/{filename}")
def get_private_upload(
    filename: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    safe_name = filename.strip()
    if not safe_name or "/" in safe_name or "\\" in safe_name or ".." in safe_name:
        raise HTTPException(status_code=404, detail="Photo not found.")

    item = (
        db.query(Item)
        .filter(
            Item.user_id == current_user.id,
            Item.image_path == f"/uploads/{safe_name}",
        )
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Photo not found.")

    target = UPLOAD_DIR / safe_name
    if not target.is_file():
        raise HTTPException(status_code=404, detail="Photo not found.")
    return FileResponse(target)


@app.get("/health")
def health_check():
    return {"status": "ok"}
