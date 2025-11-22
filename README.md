# TaskMate - AI-Powered Task Management System

A comprehensive task management application with **Machine Learning-based prioritization and auto-scheduling** that learns from user behavior and adapts to individual capabilities.

## 🚀 Key Features

### Core Features
- **User Account Management**: Secure registration, login, and session management with JWT
- **Task Management**: Full CRUD operations (Create, Read, Update, Delete)
- **Responsive Frontend**: Modern, intuitive UI for desktop, tablet, and mobile
- **RESTful Backend**: Clean API architecture with Express.js
- **Database Integration**: SQLite for development (easily switchable to PostgreSQL/MySQL)
- **Security**: JWT-based authentication, encrypted passwords, API protection

### 🤖 AI/ML Features (Differentiation from Jira)

1. **Intelligent Task Prioritization**
   - Analyzes task deadlines, dependencies, and user workload
   - Learns from user behavior patterns
   - Provides dynamic priority scores based on urgency and user capabilities

2. **Auto-Scheduling**
   - Generates optimized daily/weekly task plans
   - Considers user's learned working speed and capacity
   - Automatically distributes tasks across available time

3. **User Capability Assessment**
   - Automatically learns individual working patterns
   - Tracks speed multipliers (how fast/slow users work relative to estimates)
   - Learns task type preferences (which types users complete faster)
   - Builds confidence scores based on data volume

4. **Continuous Learning**
   - Learns from every task completion
   - Analyzes historical project data
   - Improves predictions over time
   - Adapts to user's evolving capabilities

5. **Project History Import**
   - Import data from previous projects
   - System learns from past work patterns
   - Better predictions for similar future tasks

## 📁 Project Structure

```
taskmate_project/
├── backend/              # Node.js + Express backend
│   ├── server.js        # Main server with all API endpoints
│   ├── models.js        # Sequelize database models
│   ├── package.json     # Backend dependencies
│   └── seed.js          # Database seeding (optional)
│
├── ml_service/          # Python FastAPI ML microservice
│   ├── app.py           # ML service with learning endpoints
│   ├── train.py         # Model training script
│   ├── requirements.txt # Python dependencies
│   └── models/          # Trained ML models (generated)
│
└── frontend/            # React frontend
    ├── src/
    │   ├── App.js       # Main React component
    │   ├── styles.css   # Comprehensive styling
    │   └── index.js     # React entry point
    └── package.json     # Frontend dependencies
```

## 🛠️ Installation & Setup

### Prerequisites
- **Node.js** (16+)
- **Python** (3.9+)
- **npm** and **pip**
- (Optional) **virtualenv** for Python

### Step 1: ML Service Setup

```bash
cd ml_service

# Create virtual environment (recommended)
python -m venv .venv
# Activate: 
#   Windows: .venv\Scripts\activate
#   Linux/Mac: source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Train the ML model
python train.py

# Start ML service
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

The ML service will run on `http://localhost:8000`

### Step 2: Backend Setup

```bash
cd ../backend

# Install dependencies
npm install

# Start backend server
npm start
```

The backend will run on `http://localhost:4000`

**Note**: The database (SQLite) will be automatically created at `backend/database.sqlite` on first run.

### Step 3: Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install

# Start React app
npm start
```

The frontend will run on `http://localhost:3000` and automatically open in your browser.

## 📊 Database Schema

The system uses the following tables:

- **User**: User accounts with authentication
- **Task**: Tasks with metadata, priority scores, and scheduling
- **TaskHistory**: Historical task completions for ML learning
- **UserBehavior**: User behavior patterns and preferences
- **UserCapability**: Learned user capabilities (speed, preferences)
- **ProjectHistory**: Previous project data for learning

## 🔌 API Endpoints

### Authentication
- `POST /api/register` - Register new user
- `POST /api/login` - Login and get JWT token
- `POST /api/logout` - Logout (stateless JWT)

### Tasks
- `GET /api/tasks?prioritized=true` - Get tasks (optionally AI-prioritized)
- `POST /api/tasks` - Create new task
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task
- `POST /api/tasks/:id/complete` - Mark task as complete (triggers ML learning)

### AI/ML Features
- `GET /api/schedule?period=daily|weekly` - Get auto-generated schedule
- `GET /api/capabilities` - Get learned user capabilities
- `POST /api/projects/import` - Import previous project data
- `POST /api/predict_priority` - Predict priority for a task

### ML Service Endpoints
- `POST /predict` - Predict task ETA and priority
- `POST /learn_from_completion` - Learn from task completion
- `POST /learn_from_project` - Learn from project history
- `POST /prioritize_and_schedule` - Prioritize and schedule tasks
- `POST /generate_schedule` - Generate daily/weekly schedule
- `GET /capabilities/{user_id}` - Get user capabilities
- `POST /assess_user` - Assess user capabilities

## 🎯 Usage Guide

### 1. Getting Started
1. Register a new account or login
2. Create your first task with title, description, due date, and estimated hours
3. Add tags (e.g., "dev", "urgent", "research") for better categorization

### 2. AI Prioritization
- Toggle "Show AI-Prioritized" to see tasks sorted by ML-calculated priority
- Priority considers: deadline urgency, task complexity, user capabilities, and tags

### 3. Auto-Scheduling
- Navigate to "Schedule" tab
- View AI-generated daily or weekly task distribution
- System considers your learned working capacity

### 4. Capability Learning
- Complete tasks and provide actual hours spent
- System learns your working patterns automatically
- View learned capabilities in "My Capabilities" tab
- More completions = higher confidence in predictions

### 5. Import Previous Projects
- Use "Import Project" tab to add historical data
- Helps system learn from your past work
- Format: JSON array of task objects with completion data

## 🔬 ML Algorithm Details

### ETA Prediction Model
- **Algorithm**: Gradient Boosting Regressor
- **Features**:
  - Days to deadline
  - Estimated effort hours
  - Task type tags (dev, research, etc.)
  - User speed multiplier (learned)
- **Output**: Predicted actual completion time

### Priority Scoring
- **Formula**: Weighted combination of:
  - Urgency (deadline proximity): 50%
  - Effort factor (task size): 30%
  - Tag boost (urgent tags): 10%
  - User capability: 10%

### Capability Learning
- Tracks ratio of estimated vs actual hours
- Learns per-task-type preferences
- Builds confidence based on data volume
- Updates continuously with each completion

## 🔒 Security Features

- JWT-based stateless authentication
- Bcrypt password hashing
- API endpoint protection with middleware
- User-specific data isolation
- CORS configuration for frontend-backend communication

## 🚀 Production Considerations

For production deployment:

1. **Database**: Switch from SQLite to PostgreSQL or MySQL
2. **Environment Variables**: Set proper JWT_SECRET and ML_URL
3. **HTTPS**: Enable SSL/TLS for all communications
4. **Rate Limiting**: Add rate limiting to API endpoints
5. **Error Handling**: Enhanced error logging and monitoring
6. **Docker**: Containerize services for easier deployment
7. **CI/CD**: Set up automated testing and deployment

## 🆚 Differentiation from Jira

While Jira focuses on enterprise team collaboration, TaskMate offers:

- ✅ **Personal Productivity**: Lightweight, individual-focused
- ✅ **AI Auto-Scheduling**: Jira lacks personalized AI scheduling
- ✅ **Behavior Learning**: Adapts to individual working patterns
- ✅ **Simplified UX**: Cleaner interface for personal use
- ✅ **Capability Assessment**: Learns and adapts to user capabilities
- ✅ **Better for**: Students, freelancers, individual professionals

## 📝 Development Notes

- Database file: `backend/database.sqlite` (SQLite for simplicity)
- ML models: `ml_service/models/` (generated after training)
- Frontend proxy: Configured to connect to `http://localhost:4000`
- ML service: Runs on `http://localhost:8000`

## 🤝 Contributing

This is a comprehensive task management system with ML capabilities. To extend:

1. Add more ML features (e.g., dependency detection, team collaboration)
2. Enhance UI/UX with additional views and visualizations
3. Add more sophisticated scheduling algorithms
4. Implement real-time updates with WebSockets
5. Add mobile app support

## 📄 License

This project is provided as-is for educational and development purposes.

---

**Built with**: React, Node.js, Express, FastAPI, scikit-learn, SQLite
