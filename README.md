# RoadGuardAI

RoadGuardAI is a road-safety web app with a FastAPI accident-severity prediction API and a static frontend.

## Requirements

- Python packages from `backend/requirements.txt`
- A running MySQL server and an account allowed to create the configured database and tables

Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials. The backend creates the configured database and required tables when it first connects.

## Run locally

In one terminal:

```powershell
cd backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 5000
```

In another terminal:

```powershell
cd frontend
python -m http.server 5500 --bind 127.0.0.1
```

Open <http://127.0.0.1:5500>.

The accident dataset is not included because it exceeds GitHub's per-file size limit. Place `US_Accidents_Last_3_Years.csv` in the project root to enable the hotspot endpoint.