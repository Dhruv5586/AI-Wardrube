import os
from pathlib import Path
from urllib.parse import quote, unquote
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"
load_dotenv(dotenv_path=ENV_PATH, override=True)

DB_PATH = BASE_DIR / "wardrobe.db"
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _normalize_db_url(raw_url: str) -> str:
    url = raw_url.strip()
    if not url:
        return f"sqlite:///{DB_PATH}"
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql://", 1)

    # Safely URL-encode '@' or special chars in password if present
    if url.startswith("postgresql://"):
        scheme_end = len("postgresql://")
        slash_idx = url.find("/", scheme_end)
        authority = url[scheme_end:] if slash_idx == -1 else url[scheme_end:slash_idx]
        rest = "" if slash_idx == -1 else url[slash_idx:]
        at_idx = authority.rfind("@")
        if at_idx != -1:
            userinfo = authority[:at_idx]
            hostpart = authority[at_idx + 1 :]
            if ":" in userinfo:
                user, pwd = userinfo.split(":", 1)
                encoded_pwd = quote(unquote(pwd), safe="")
                return f"postgresql://{user}:{encoded_pwd}@{hostpart}{rest}"

    return url


SQLALCHEMY_DATABASE_URL = _normalize_db_url(os.getenv("DATABASE_URL", ""))

connect_args = (
    {"check_same_thread": False}
    if SQLALCHEMY_DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args=connect_args)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
