from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import joblib
import numpy as np
import pandas as pd
import os
import json
from datetime import datetime, timedelta
import sqlite3
from collections import defaultdict

MODEL_PATH = 'models/eta_model_v1.pkl'
CAPABILITY_MODEL_PATH = 'models/capability_model.pkl'
DB_PATH = '../backend/database.sqlite'

app = FastAPI(title='TaskMate ML Service')
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

class TaskPayload(BaseModel):
    title: str = ''
    description: str = ''
    due_date: Optional[str] = None
    estimated_effort_hours: float = 1.0
    tags: List[str] = []
    user_id: Optional[int] = None
    id: Optional[int] = None
    priority_score: Optional[float] = None

class CompletionData(BaseModel):
    user_id: int
    task_history: dict

class ProjectData(BaseModel):
    user_id: int
    project: dict
    task_histories: List[dict]

class PrioritizeRequest(BaseModel):
    tasks: List[dict]
    user_id: int

class ScheduleRequest(BaseModel):
    tasks: List[dict]
    user_id: int
    period: str = 'daily'

# Global models
eta_model = None
user_capabilities = {}  # In-memory cache: {user_id: {capability_type: value}}

def load_models():
    global eta_model
    if os.path.exists(MODEL_PATH):
        eta_model = joblib.load(MODEL_PATH)
        print(f'Loaded ETA model from {MODEL_PATH}')
    else:
        print(f'ETA model not found at {MODEL_PATH}, using defaults')

def get_user_capability(user_id: int, capability_type: str = 'speed_multiplier') -> float:
    """Get user capability from database or cache"""
    if user_id in user_capabilities and capability_type in user_capabilities[user_id]:
        return user_capabilities[user_id][capability_type]
    
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute('''
            SELECT value, confidence FROM UserCapability 
            WHERE user_id = ? AND capability_type = ?
            ORDER BY updated_at DESC LIMIT 1
        ''', (user_id, capability_type))
        row = cursor.fetchone()
        conn.close()
        
        if row:
            value, confidence = row
            if user_id not in user_capabilities:
                user_capabilities[user_id] = {}
            user_capabilities[user_id][capability_type] = value
            return value
    except Exception as e:
        print(f'Error loading capability: {e}')
    
    return 1.0  # Default: average speed

def update_user_capability(user_id: int, capability_type: str, value: float, confidence: float = 0.7):
    """Update user capability in database"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute('''
            INSERT OR REPLACE INTO UserCapability (user_id, capability_type, value, confidence, updated_at)
            VALUES (?, ?, ?, ?, ?)
        ''', (user_id, capability_type, value, confidence, datetime.now().isoformat()))
        conn.commit()
        conn.close()
        
        if user_id not in user_capabilities:
            user_capabilities[user_id] = {}
        user_capabilities[user_id][capability_type] = value
    except Exception as e:
        print(f'Error updating capability: {e}')

def learn_from_completions(user_id: int):
    """Learn user capabilities from task completion history"""
    try:
        conn = sqlite3.connect(DB_PATH)
        df = pd.read_sql_query('''
            SELECT estimated_hours, actual_hours, tags, task_type, project_name
            FROM TaskHistory WHERE user_id = ?
        ''', conn, params=(user_id,))
        conn.close()
        
        if len(df) < 3:  # Need at least 3 completions
            return
        
        # Calculate speed multiplier (how fast/slow user is relative to estimates)
        df['speed_ratio'] = df['estimated_hours'] / (df['actual_hours'] + 0.1)
        avg_speed = df['speed_ratio'].mean()
        confidence = min(1.0, len(df) / 20.0)  # More data = higher confidence
        
        update_user_capability(user_id, 'speed_multiplier', float(avg_speed), confidence)
        
        # Learn task type preferences (which types user completes faster)
        if 'task_type' in df.columns:
            type_speeds = df.groupby('task_type')['speed_ratio'].mean()
            for task_type, speed in type_speeds.items():
                update_user_capability(user_id, f'preference_{task_type}', float(speed), confidence * 0.8)
        
        print(f'Learned capabilities for user {user_id}: speed={avg_speed:.2f}, confidence={confidence:.2f}')
    except Exception as e:
        print(f'Error learning from completions: {e}')

@app.on_event('startup')
def startup_event():
    load_models()

@app.post('/predict')
def predict(payload: dict):
    """Predict task ETA and priority"""
    task_data = payload.get('task', {})
    user_id = payload.get('user_id') or task_data.get('user_id')
    
    # Extract features
    days_to_due = 7
    if task_data.get('due_date'):
        try:
            dd = datetime.fromisoformat(task_data['due_date'].replace('Z', '+00:00'))
            days_to_due = max(0, (dd - datetime.now()).days)
        except:
            days_to_due = 7
    
    estimated_effort = task_data.get('estimated_effort_hours', 1.0)
    tags = task_data.get('tags', [])
    tag_dev = 1 if 'dev' in tags or 'development' in tags else 0
    tag_research = 1 if 'research' in tags else 0
    tag_urgent = 1 if 'urgent' in tags else 0
    
    # Get user-specific speed multiplier
    user_speed = get_user_capability(user_id, 'speed_multiplier') if user_id else 1.0
    
    # Predict ETA
    features = [[days_to_due, estimated_effort, tag_dev, tag_research, user_speed]]
    if eta_model:
        predicted_hours = float(eta_model.predict(features)[0])
    else:
        predicted_hours = estimated_effort * user_speed
    
    # Calculate priority score (0-1, higher = more urgent)
    urgency = max(0, 1 - days_to_due / 30)  # More urgent as deadline approaches
    effort_factor = 1 / (1 + predicted_hours / 10)  # Smaller tasks get slight boost
    tag_boost = 0.1 if tag_urgent else 0
    priority = float(0.5 * urgency + 0.3 * effort_factor + 0.1 * tag_boost + 0.1 * (1 - user_speed))
    priority = min(1.0, max(0.0, priority))
    
    return {
        'predicted_hours': predicted_hours,
        'priority_score': priority,
        'user_speed_multiplier': user_speed
    }

@app.post('/learn_from_completion')
def learn_from_completion(data: CompletionData):
    """Learn from a completed task"""
    learn_from_completions(data.user_id)
    return {'success': True, 'message': 'Learned from completion'}

@app.post('/learn_from_project')
def learn_from_project(data: ProjectData):
    """Learn from a completed project"""
    learn_from_completions(data.user_id)
    
    # Analyze project-level patterns
    try:
        conn = sqlite3.connect(DB_PATH)
        df = pd.read_sql_query('''
            SELECT * FROM TaskHistory WHERE user_id = ? AND project_name = ?
        ''', conn, params=(data.user_id, data.project.get('project_name')))
        conn.close()
        
        if len(df) > 0:
            # Learn project-specific patterns
            project_speed = (df['estimated_hours'].sum() / (df['actual_hours'].sum() + 0.1))
            update_user_capability(
                data.user_id, 
                f'project_{data.project.get("project_name", "default")}',
                float(project_speed),
                0.6
            )
    except Exception as e:
        print(f'Error learning from project: {e}')
    
    return {'success': True, 'message': 'Learned from project'}

@app.post('/prioritize_and_schedule')
def prioritize_and_schedule(request: PrioritizeRequest):
    """Prioritize tasks and suggest scheduling"""
    tasks = request.tasks
    user_id = request.user_id
    
    # Get user capabilities
    user_speed = get_user_capability(user_id, 'speed_multiplier')
    
    prioritized_tasks = []
    for task in tasks:
        # Calculate priority for each task
        days_to_due = 7
        if task.get('due_date'):
            try:
                dd = datetime.fromisoformat(task['due_date'].replace('Z', '+00:00'))
                days_to_due = max(0, (dd - datetime.now()).days)
            except:
                days_to_due = 7
        
        estimated = task.get('estimated_effort_hours', 1.0)
        tags = task.get('tags', [])
        tag_urgent = 1 if 'urgent' in tags else 0
        
        urgency = max(0, 1 - days_to_due / 30)
        effort_factor = 1 / (1 + estimated / 10)
        priority = 0.5 * urgency + 0.3 * effort_factor + 0.1 * tag_urgent + 0.1 * (1 - user_speed)
        priority = min(1.0, max(0.0, priority))
        
        # Suggest scheduled date based on priority and workload
        if days_to_due > 0:
            # Schedule high priority tasks earlier
            days_offset = int(days_to_due * (1 - priority * 0.5))
            scheduled_date = (datetime.now() + timedelta(days=days_offset)).isoformat()
        else:
            scheduled_date = datetime.now().isoformat()
        
        prioritized_tasks.append({
            'id': task.get('id'),
            'priority_score': priority,
            'scheduled_date': scheduled_date
        })
    
    # Sort by priority
    prioritized_tasks.sort(key=lambda x: x['priority_score'], reverse=True)
    
    return {'prioritized_tasks': prioritized_tasks}

@app.post('/generate_schedule')
def generate_schedule(request: ScheduleRequest):
    """Generate daily or weekly schedule"""
    tasks = request.tasks
    user_id = request.user_id
    period = request.period
    
    # Get user capabilities
    user_speed = get_user_capability(user_id, 'speed_multiplier')
    daily_capacity = 8.0 * user_speed  # Assume 8 hours/day, adjusted by user speed
    
    # Prioritize all tasks
    task_priorities = []
    for task in tasks:
        days_to_due = 7
        if task.get('due_date'):
            try:
                dd = datetime.fromisoformat(task['due_date'].replace('Z', '+00:00'))
                days_to_due = max(0, (dd - datetime.now()).days)
            except:
                days_to_due = 7
        
        estimated = task.get('estimated_effort_hours', 1.0)
        tags = task.get('tags', [])
        tag_urgent = 1 if 'urgent' in tags else 0
        
        urgency = max(0, 1 - days_to_due / 30)
        effort_factor = 1 / (1 + estimated / 10)
        priority = 0.5 * urgency + 0.3 * effort_factor + 0.1 * tag_urgent + 0.1 * (1 - user_speed)
        
        task_priorities.append({
            'task': task,
            'priority': priority,
            'estimated_hours': estimated
        })
    
    # Sort by priority
    task_priorities.sort(key=lambda x: x['priority'], reverse=True)
    
    # Schedule tasks
    schedule = []
    current_date = datetime.now().date()
    current_day_hours = 0.0
    day_index = 0
    
    max_days = 7 if period == 'weekly' else 1
    
    for tp in task_priorities:
        task = tp['task']
        hours = tp['estimated_hours']
        
        # If task doesn't fit in current day, move to next day
        if current_day_hours + hours > daily_capacity and day_index < max_days - 1:
            day_index += 1
            current_day_hours = 0.0
            current_date = datetime.now().date() + timedelta(days=day_index)
        
        if day_index < max_days:
            schedule.append({
                'task_id': task.get('id'),
                'task_title': task.get('title'),
                'scheduled_date': current_date.isoformat(),
                'scheduled_hours': hours,
                'priority': tp['priority']
            })
            current_day_hours += hours
    
    return {
        'period': period,
        'schedule': schedule,
        'total_hours': sum(s['scheduled_hours'] for s in schedule),
        'user_daily_capacity': daily_capacity
    }

@app.get('/capabilities/{user_id}')
def get_capabilities(user_id: int):
    """Get learned capabilities for a user"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute('''
            SELECT capability_type, value, confidence, updated_at
            FROM UserCapability WHERE user_id = ?
            ORDER BY updated_at DESC
        ''', (user_id,))
        rows = cursor.fetchall()
        conn.close()
        
        capabilities = []
        for row in rows:
            capabilities.append({
                'capability_type': row[0],
                'value': row[1],
                'confidence': row[2],
                'updated_at': row[3]
            })
        
        return {'user_id': user_id, 'capabilities': capabilities}
    except Exception as e:
        return {'user_id': user_id, 'capabilities': [], 'error': str(e)}

@app.post('/assess_user')
def assess_user(user_id: int):
    """Assess user capabilities based on all available data"""
    learn_from_completions(user_id)
    return get_capabilities(user_id)
