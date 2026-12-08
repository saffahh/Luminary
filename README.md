# Luminary

A blogging platform: **Django REST** backend + **React (Vite)** frontend, with an author dashboard and an AI assistant (Google Gemini).

## Quick start

### 1. Backend
```bash
cd backend
python -m venv venv && source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # only if you don't already have a .env; set SECRET_KEY (+ GEMINI_API_KEY for the chatbot)
python manage.py migrate
python manage.py runserver  # http://127.0.0.1:8000  (API docs at "/" while DEBUG=True)
python manage.py test api   # 68 tests
```

### 2. Frontend
```bash
cd frontend
npm install                 # new packages were added (bootstrap-icons, fontawesome, dompurify)
npm run dev                 # http://localhost:5173
npm run lint && npm run build
```
The dev server proxies `/api` and `/media` to Django, so no CORS or URL configuration is needed.

### Testing on your phone
```bash
npm run dev:host            # then open http://<your-computer-LAN-IP>:5173 on the phone
```
Django keeps running on 127.0.0.1; the Vite proxy forwards requests, so it just works.

## Configuration
Backend settings come from `backend/.env` (see `.env.example`): `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`,
`CORS_ALLOWED_ORIGINS`, `CLIENT_URL`, `GEMINI_API_KEY`, e-mail settings, etc.
Frontend (only for production on a different domain): `VITE_API_BASE_URL`, `VITE_SERVER_URL` (see `frontend/.env.example`).

Password-reset e-mails are printed in the Django console by default; configure SMTP in `.env` for real delivery.

See **CHANGES.md** for everything that was fixed and improved.
