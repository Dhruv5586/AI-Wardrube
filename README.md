# AI Wardrobe

Personal digital closet and AI outfit stylist built with React + Vite, FastAPI, SQLite, and Gemini API.

## Phase 1: Digital Closet (Implemented)
- Upload, view, search, filter, edit (including optional photo replacement), and delete wardrobe items.
- Tracks progress toward the 20-item Phase 1 closet goal.
- Categories: `top`, `bottom`, `dress`, `outerwear`, `shoes`, `sunglasses`, `accessory`.

## Running Locally

### 1. Backend (FastAPI + SQLite)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
