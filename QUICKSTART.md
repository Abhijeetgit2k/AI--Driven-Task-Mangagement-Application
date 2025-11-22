# TaskMate Quick Start Guide

Get TaskMate up and running in 5 minutes!

## Prerequisites Check

Make sure you have:
- ✅ Node.js 16+ installed (`node --version`)
- ✅ Python 3.9+ installed (`python --version`)
- ✅ npm installed (`npm --version`)
- ✅ pip installed (`pip --version`)

## Step-by-Step Setup

### 1. Train ML Model (Terminal 1)

```bash
cd ml_service
pip install -r requirements.txt
python train.py
```

You should see:
```
Training ETA Prediction Model...
==================================================
Training MAE: X.XX hours
Validation MAE: X.XX hours
✓ Saved model to models/eta_model_v1.pkl
```

### 2. Start ML Service (Terminal 1 - keep running)

```bash
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

You should see:
```
INFO:     Uvicorn running on http://0.0.0.0:8000
```

### 3. Setup Backend (Terminal 2)

```bash
cd backend
npm install
npm run seed  # Optional: creates test user
npm start
```

You should see:
```
Backend listening on 4000
```

**Test user credentials** (if you ran seed):
- Email: `test@example.com`
- Password: `test123`

### 4. Start Frontend (Terminal 3)

```bash
cd frontend
npm install
npm start
```

Browser should automatically open at `http://localhost:3000`

## First Steps in the App

1. **Register/Login**
   - Click "Register" tab
   - Enter name, email, password
   - Or use test credentials if you seeded

2. **Create Your First Task**
   - Fill in task details
   - Add tags like "dev", "urgent", "research"
   - Set due date and estimated hours
   - Click "Add Task"

3. **See AI Prioritization**
   - Toggle "Show AI-Prioritized" checkbox
   - Tasks will be sorted by ML-calculated priority
   - Higher priority = more urgent/important

4. **Complete a Task**
   - Enter actual hours spent (optional)
   - Click "Complete"
   - System learns from this completion!

5. **View Your Schedule**
   - Click "Schedule" tab
   - See AI-generated daily/weekly plan
   - System considers your learned capacity

6. **Check Your Capabilities**
   - Click "My Capabilities" tab
   - See what the AI has learned about you
   - More completions = better insights

## Troubleshooting

### ML Service won't start
- Make sure port 8000 is not in use
- Check Python version: `python --version` (need 3.9+)
- Verify dependencies: `pip list | grep fastapi`

### Backend errors
- Check if port 4000 is available
- Verify Node.js version: `node --version` (need 16+)
- Try deleting `database.sqlite` and restarting

### Frontend won't connect
- Verify backend is running on port 4000
- Check browser console for errors
- Verify `REACT_APP_API` in `.env` (if using)

### ML predictions not working
- Ensure ML service is running on port 8000
- Check ML service logs for errors
- Verify model file exists: `ml_service/models/eta_model_v1.pkl`

## Next Steps

- Complete more tasks to improve ML learning
- Import previous project data via "Import Project" tab
- Experiment with different task types and tags
- View how priority scores change based on deadlines

## Need Help?

Check the main `README.md` for detailed documentation and API reference.

Happy task managing! 🚀

