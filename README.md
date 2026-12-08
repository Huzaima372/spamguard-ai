# SpamGuard AI — Email Spam Classification System

Full-stack React + FastAPI website for the Email Spam Classification model
(TF-IDF → Logistic Regression), ready to deploy with **Render** (backend) and
**Vercel** (frontend).

```
spamguard/
├── backend/                FastAPI API  → Render
│   ├── app/main.py         API: /health, /api/predict, /api/model-info
│   ├── app/train.py        trains the model exactly like the notebook
│   ├── data/               optional: your mail_data.csv
│   ├── models/             spam_model.pkl + vectorizer.pkl (generated)
│   └── requirements.txt
├── frontend/               React + Vite + Tailwind  → Vercel
│   ├── src/                App.jsx, api.js, styles.css
│   └── vercel.json         SPA routing + build settings
├── ml/                     original notebook
└── render.yaml             Render Blueprint
```

## What was fixed

| Problem | Fix |
|---|---|
| No model files in the project, and the notebook never saved the TF-IDF vectorizer → every prediction returned **503** | `app/train.py` reproduces the notebook (same split, TF-IDF and Logistic Regression settings) and saves **both** files. It runs automatically during the Render build, and again on startup if the files are missing. |
| CORS only allowed `localhost:5173` → the Vercel site would be blocked | `ALLOWED_ORIGINS` / `ALLOWED_ORIGIN_REGEX` environment variables |
| Refreshing `/predict`, `/model`… on Vercel gave **404** | `vercel.json` rewrites all routes to `index.html` |
| No Render config, no Python version pin | `render.yaml` + `.python-version` (3.11.9) |
| Requests failed while the free Render server was waking up | 75 s timeout, automatic health retries, clear "waking up" messages, API status badge |
| Prediction history showed the whole email instead of its first line (`split('\\n')` bug) | Fixed; history reading is also crash-safe |
| Confidence bar was always red, even for Ham | Green bar for Ham |
| Model page always showed hard-coded numbers | Shows the real accuracy, precision, recall and dataset size from training |
| Duplicate `SpamGuard_AI_FullStack.zip` inside the project | Removed |

---

## 1. Put the project on GitHub

```bash
cd spamguard
git init && git add . && git commit -m "SpamGuard AI"
git branch -M main
git remote add origin https://github.com/<you>/spamguard-ai.git
git push -u origin main
```

**Optional but recommended:** copy the `mail_data.csv` you used in Colab to
`backend/data/mail_data.csv` before committing, so the deployed model is trained on
exactly your data. Without it, the build downloads the public UCI SMS Spam Collection
(the same 5,572 messages, CC BY 4.0).

## 2. Deploy the backend on Render

1. https://dashboard.render.com → **New → Blueprint** → choose your repository.
2. Render reads `render.yaml` and creates **spamguard-api** → click **Apply**.
3. Wait for the build. The log shows the training metrics (`"test_accuracy": 0.96…`).
4. Open `https://spamguard-api.onrender.com/health` → `"model_loaded": true`.

<details><summary>Manual setup instead of Blueprint</summary>

New → Web Service → your repo, then:

- Root Directory: `backend`
- Runtime: Python 3
- Build Command: `pip install -r requirements.txt && python -m app.train --no-fail`
- Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Health Check Path: `/health`
- Environment: `PYTHON_VERSION=3.11.9`, `ALLOWED_ORIGINS=*`
</details>

## 3. Deploy the frontend on Vercel

1. https://vercel.com/new → import the same repository.
2. **Root Directory: `frontend`** (Framework Preset: Vite is detected automatically).
3. **Environment Variables**:
   - `VITE_API_URL` = `https://spamguard-api.onrender.com` (your Render URL)
   - optional: `VITE_GITHUB_URL`, `VITE_CONTACT_EMAIL`
4. **Deploy.**

> `VITE_*` variables are baked in at build time. If you change one, redeploy on Vercel.

## 4. Lock down CORS (recommended)

In Render → spamguard-api → **Environment**, set
`ALLOWED_ORIGINS=https://your-app.vercel.app` and, to also allow Vercel preview
deployments, `ALLOWED_ORIGIN_REGEX=https://your-app-.*\.vercel\.app`.

---

## Run locally

```bash
# backend
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m app.train                # creates models/spam_model.pkl + vectorizer.pkl
uvicorn app.main:app --reload --port 8000     # docs: http://localhost:8000/docs

# frontend (new terminal)
cd frontend
cp .env.example .env               # set VITE_API_URL=http://localhost:8000
npm install
npm run dev                        # http://localhost:5173
```

## API

| Method | Path | Description |
|---|---|---|
| GET | `/health` (also `/api/health`) | `model_loaded`, `training`, `error` |
| GET | `/api/model-info` | Model settings + real training metrics |
| POST | `/api/predict` | `{"email": "..."}` → `label`, `spam_probability`, `ham_probability`, `confidence`, `processing_time_ms` |

## Notes

- **Render free plan:** the service sleeps after 15 minutes without traffic. The first
  request then takes about 30–60 s; the site shows "Connecting…" and retries
  automatically.
- **Using your original `spam_model.sav`:** it only works together with the exact fitted
  vectorizer from the same Colab run, which the notebook never saved. Retraining
  (automatic) gives an equivalent model with the same settings.
- Prediction history is stored in the browser (localStorage); there is no database.
