# Train ML models for TaskMate with a month of realistic sample data
# - ETA prediction model
# - User capability assessment models
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score
import joblib
import os
from datetime import datetime, timedelta

os.makedirs('models', exist_ok=True)

print("Training ETA Prediction Model with One Month of Sample Data...")
print("=" * 60)

# Generate realistic month-long dataset (30 days)
# Simulating multiple users with different working patterns
N_USERS = 5
DAYS_IN_MONTH = 30
TASKS_PER_DAY = 3  # Average tasks per day per user
N = N_USERS * DAYS_IN_MONTH * TASKS_PER_DAY  # ~450 tasks

np.random.seed(42)

# Simulate different user profiles
user_profiles = {
    'fast_developer': {'speed': 0.85, 'pref_dev': 1.2, 'pref_research': 0.7},
    'careful_researcher': {'speed': 1.15, 'pref_dev': 0.8, 'pref_research': 1.3},
    'balanced_worker': {'speed': 1.0, 'pref_dev': 1.0, 'pref_research': 1.0},
    'slow_but_thorough': {'speed': 1.25, 'pref_dev': 0.9, 'pref_research': 1.1},
    'fast_multitasker': {'speed': 0.9, 'pref_dev': 1.1, 'pref_research': 0.95}
}

# Generate features
user_ids = []
days_to_due = []
estimated_effort = []
tag_dev = []
tag_research = []
tag_urgent = []
user_speed = []
actual_time = []
task_types = []

# Generate tasks over the month
current_date = datetime.now() - timedelta(days=30)

for i in range(N):
    # Assign user (cycling through profiles)
    user_idx = i % N_USERS
    user_id = user_idx + 1
    profile_name = list(user_profiles.keys())[user_idx]
    profile = user_profiles[profile_name]
    
    # Task appears on a random day in the month
    task_day = np.random.randint(0, DAYS_IN_MONTH)
    task_date = current_date + timedelta(days=task_day)
    
    # Due date: 0-45 days from task creation
    days_until_due = np.random.randint(0, 45)
    due_date = task_date + timedelta(days=days_until_due)
    days_to_due.append(max(0, (due_date - task_date).days))
    
    # Task characteristics
    task_type = np.random.choice(['dev', 'research', 'design', 'writing', 'meeting', 'general'], 
                                 p=[0.3, 0.2, 0.15, 0.15, 0.1, 0.1])
    task_types.append(task_type)
    
    # Estimated effort: varies by task type
    if task_type == 'dev':
        est = np.clip(np.random.normal(6, 3), 1, 20)
        tag_dev.append(1)
        tag_research.append(0)
    elif task_type == 'research':
        est = np.clip(np.random.normal(4, 2), 1, 15)
        tag_dev.append(0)
        tag_research.append(1)
    else:
        est = np.clip(np.random.normal(3, 1.5), 0.5, 10)
        tag_dev.append(0)
        tag_research.append(0)
    
    estimated_effort.append(est)
    
    # Urgency: 20% of tasks are urgent
    is_urgent = np.random.binomial(1, 0.2)
    tag_urgent.append(is_urgent)
    
    # User speed multiplier (base speed with some variation)
    base_speed = profile['speed']
    daily_variation = np.random.normal(1.0, 0.1)  # Daily variation
    user_speed_val = base_speed * daily_variation
    user_speed.append(user_speed_val)
    
    # Task type preference multiplier
    if task_type == 'dev':
        type_multiplier = profile['pref_dev']
    elif task_type == 'research':
        type_multiplier = profile['pref_research']
    else:
        type_multiplier = 1.0
    
    # Calculate actual time based on:
    # - Estimated effort
    # - User speed (capability)
    # - Task type preference
    # - Urgency (urgent tasks might be rushed or take longer)
    # - Deadline pressure (closer deadlines = more pressure)
    urgency_factor = 1.0
    if is_urgent:
        urgency_factor = np.random.choice([0.9, 1.2], p=[0.6, 0.4])  # 60% rush, 40% take longer
    
    deadline_pressure = 1.0
    if days_to_due[-1] < 3:
        deadline_pressure = 0.95  # Slight rush for very close deadlines
    elif days_to_due[-1] > 20:
        deadline_pressure = 1.05  # Slight delay for far deadlines
    
    # Research tasks typically take longer than estimated
    research_factor = 1.15 if task_type == 'research' else 1.0
    
    actual = (
        estimated_effort[-1] * 
        user_speed_val * 
        type_multiplier * 
        urgency_factor * 
        deadline_pressure *
        research_factor +
        np.random.normal(0, 0.3)  # Random variation
    )
    actual = np.clip(actual, 0.1, 50)
    actual_time.append(actual)
    
    user_ids.append(user_id)

# Create DataFrame
df = pd.DataFrame({
    'user_id': user_ids,
    'days_to_due': days_to_due,
    'estimated_effort': estimated_effort,
    'tag_dev': tag_dev,
    'tag_research': tag_research,
    'tag_urgent': tag_urgent,
    'user_speed': user_speed,
    'actual_time': actual_time,
    'task_type': task_types
})

print(f"\nGenerated {len(df)} tasks across {N_USERS} users over {DAYS_IN_MONTH} days")
print(f"Average tasks per user: {len(df) / N_USERS:.1f}")
print(f"Average estimated hours: {df['estimated_effort'].mean():.2f}")
print(f"Average actual hours: {df['actual_time'].mean():.2f}")
print(f"Overall speed ratio: {(df['estimated_effort'] / df['actual_time']).mean():.2f}")

# Feature engineering
X = df[['days_to_due', 'estimated_effort', 'tag_dev', 'tag_research', 'user_speed']]
y = df['actual_time']

# Split data
X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.2, random_state=42, stratify=None)

print(f"\nTraining set: {len(X_train)} samples")
print(f"Validation set: {len(X_val)} samples")

# Train model with better hyperparameters
model = GradientBoostingRegressor(
    n_estimators=200,
    learning_rate=0.08,
    max_depth=6,
    min_samples_split=8,
    min_samples_leaf=4,
    subsample=0.8,
    random_state=42,
    verbose=1
)

print("\nTraining model...")
model.fit(X_train, y_train)

# Evaluate
train_preds = model.predict(X_train)
val_preds = model.predict(X_val)

train_mae = mean_absolute_error(y_train, train_preds)
val_mae = mean_absolute_error(y_val, val_preds)
train_r2 = r2_score(y_train, train_preds)
val_r2 = r2_score(y_val, val_preds)

print("\n" + "=" * 60)
print("MODEL PERFORMANCE")
print("=" * 60)
print(f"Training MAE:   {train_mae:.2f} hours")
print(f"Validation MAE: {val_mae:.2f} hours")
print(f"Training R²:    {train_r2:.3f}")
print(f"Validation R²:  {val_r2:.3f}")

# Feature importance
feature_importance = pd.DataFrame({
    'feature': X.columns,
    'importance': model.feature_importances_
}).sort_values('importance', ascending=False)

print("\n" + "=" * 60)
print("FEATURE IMPORTANCE")
print("=" * 60)
print(feature_importance.to_string(index=False))

# Save model
joblib.dump(model, 'models/eta_model_v1.pkl')
print(f"\n✓ Model saved to models/eta_model_v1.pkl")

# Generate sample user capability data for testing
print("\n" + "=" * 60)
print("GENERATING SAMPLE USER CAPABILITIES")
print("=" * 60)

# Calculate average speed for each user
for user_id in range(1, N_USERS + 1):
    user_data = df[df['user_id'] == user_id]
    if len(user_data) > 0:
        avg_speed = (user_data['estimated_effort'] / user_data['actual_time']).mean()
        profile_name = list(user_profiles.keys())[user_id - 1]
        print(f"User {user_id} ({profile_name}):")
        print(f"  - Average speed multiplier: {avg_speed:.2f}")
        print(f"  - Tasks completed: {len(user_data)}")
        print(f"  - Avg estimated: {user_data['estimated_effort'].mean():.2f}h")
        print(f"  - Avg actual: {user_data['actual_time'].mean():.2f}h")

print("\n" + "=" * 60)
print("TRAINING COMPLETE!")
print("=" * 60)
print("\nThe model is ready to:")
print("  ✓ Predict task completion times")
print("  ✓ Prioritize tasks based on urgency and user capabilities")
print("  ✓ Generate optimized daily/weekly schedules")
print("  ✓ Learn from new task completions")
print("\nNext steps:")
print("  1. Start ML service: uvicorn app:app --reload --port 8000")
print("  2. The model will automatically load on startup")
print("  3. Users can now create tasks and get AI-powered scheduling!")
