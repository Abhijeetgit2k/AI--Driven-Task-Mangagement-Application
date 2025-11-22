# How to Start TaskMate Services

## Terminal 1 - ML Service (Python)

**Option 1: Using python -m (Recommended)**
```powershell
cd C:\Users\Admin\Downloads\taskmate_project\ml_service
python -m uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

**Option 2: If that doesn't work, install dependencies first**
```powershell
cd C:\Users\Admin\Downloads\taskmate_project\ml_service
pip install -r requirements.txt
python -m uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

---

## Terminal 2 - Backend (Node.js)

```powershell
cd C:\Users\Admin\Downloads\taskmate_project\backend
npm start
```

---

## Terminal 3 - Frontend (React)

```powershell
cd C:\Users\Admin\Downloads\taskmate_project\frontend
npm start
```

---

## Alternative: Use py instead of python

If `python` doesn't work, try `py`:

```powershell
cd C:\Users\Admin\Downloads\taskmate_project\ml_service
py -m uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

---

## Check Python Installation

To verify Python is installed:
```powershell
python --version
# or
py --version
```

If Python is not installed, download from python.org

