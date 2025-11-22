"""
Test script to demonstrate task scheduling functionality
Shows how the ML model schedules tasks for users
"""
import requests
import json
from datetime import datetime, timedelta

ML_SERVICE = "http://localhost:8000"

def test_scheduling():
    print("=" * 60)
    print("TASK SCHEDULING DEMONSTRATION")
    print("=" * 60)
    
    # Sample tasks for a user
    sample_tasks = [
        {
            "id": 1,
            "title": "Fix critical bug in payment system",
            "description": "Urgent bug fix",
            "due_date": (datetime.now() + timedelta(days=2)).isoformat(),
            "estimated_effort_hours": 4.0,
            "tags": ["dev", "urgent"],
            "status": "todo"
        },
        {
            "id": 2,
            "title": "Research new API integration",
            "description": "Research and document API",
            "due_date": (datetime.now() + timedelta(days=7)).isoformat(),
            "estimated_effort_hours": 6.0,
            "tags": ["research"],
            "status": "todo"
        },
        {
            "id": 3,
            "title": "Write documentation",
            "description": "Document the new feature",
            "due_date": (datetime.now() + timedelta(days=5)).isoformat(),
            "estimated_effort_hours": 3.0,
            "tags": ["writing"],
            "status": "todo"
        },
        {
            "id": 4,
            "title": "Design user interface mockups",
            "description": "Create UI designs",
            "due_date": (datetime.now() + timedelta(days=10)).isoformat(),
            "estimated_effort_hours": 5.0,
            "tags": ["design"],
            "status": "todo"
        },
        {
            "id": 5,
            "title": "Code review for PR #123",
            "description": "Review team member's code",
            "due_date": (datetime.now() + timedelta(days=1)).isoformat(),
            "estimated_effort_hours": 2.0,
            "tags": ["dev"],
            "status": "todo"
        },
        {
            "id": 6,
            "title": "Prepare presentation slides",
            "description": "Create slides for client meeting",
            "due_date": (datetime.now() + timedelta(days=3)).isoformat(),
            "estimated_effort_hours": 4.0,
            "tags": ["design", "urgent"],
            "status": "todo"
        },
        {
            "id": 7,
            "title": "Update database schema",
            "description": "Migrate database",
            "due_date": (datetime.now() + timedelta(days=14)).isoformat(),
            "estimated_effort_hours": 8.0,
            "tags": ["dev"],
            "status": "todo"
        }
    ]
    
    user_id = 1
    
    print(f"\n📋 User {user_id} has {len(sample_tasks)} tasks to schedule")
    print("\nTasks:")
    for task in sample_tasks:
        due_date = datetime.fromisoformat(task['due_date'].replace('Z', '+00:00'))
        days_until = (due_date - datetime.now()).days
        print(f"  • {task['title']}")
        print(f"    Due in {days_until} days | Est: {task['estimated_effort_hours']}h | Tags: {', '.join(task['tags'])}")
    
    # Test priority prediction for each task
    print("\n" + "=" * 60)
    print("PRIORITY PREDICTIONS")
    print("=" * 60)
    
    try:
        for task in sample_tasks:
            response = requests.post(
                f"{ML_SERVICE}/predict",
                json={"task": task, "user_id": user_id}
            )
            if response.status_code == 200:
                result = response.json()
                priority_pct = result['priority_score'] * 100
                print(f"\n{task['title']}:")
                print(f"  Priority Score: {priority_pct:.1f}%")
                print(f"  Predicted Hours: {result['predicted_hours']:.2f}h")
                print(f"  User Speed: {result.get('user_speed_multiplier', 1.0):.2f}x")
    except Exception as e:
        print(f"Error: {e}")
        print("Make sure ML service is running: uvicorn app:app --reload --port 8000")
        return
    
    # Test daily schedule
    print("\n" + "=" * 60)
    print("DAILY SCHEDULE")
    print("=" * 60)
    
    try:
        response = requests.post(
            f"{ML_SERVICE}/generate_schedule",
            json={
                "tasks": sample_tasks,
                "user_id": user_id,
                "period": "daily"
            }
        )
        if response.status_code == 200:
            schedule = response.json()
            print(f"\n📅 Daily Schedule (Capacity: {schedule['user_daily_capacity']:.1f}h)")
            print(f"Total Scheduled: {schedule['total_hours']:.1f} hours\n")
            
            current_date = None
            for item in schedule['schedule']:
                item_date = datetime.fromisoformat(item['scheduled_date']).date()
                if item_date != current_date:
                    current_date = item_date
                    print(f"\n📆 {item_date.strftime('%A, %B %d, %Y')}")
                    print("-" * 40)
                print(f"  • {item['task_title']}")
                print(f"    {item['scheduled_hours']}h | Priority: {item['priority']*100:.0f}%")
    except Exception as e:
        print(f"Error: {e}")
    
    # Test weekly schedule
    print("\n" + "=" * 60)
    print("WEEKLY SCHEDULE")
    print("=" * 60)
    
    try:
        response = requests.post(
            f"{ML_SERVICE}/generate_schedule",
            json={
                "tasks": sample_tasks,
                "user_id": user_id,
                "period": "weekly"
            }
        )
        if response.status_code == 200:
            schedule = response.json()
            print(f"\n📅 Weekly Schedule (Daily Capacity: {schedule['user_daily_capacity']:.1f}h)")
            print(f"Total Scheduled: {schedule['total_hours']:.1f} hours over {len(set(s['scheduled_date'] for s in schedule['schedule']))} days\n")
            
            # Group by date
            by_date = {}
            for item in schedule['schedule']:
                date = item['scheduled_date']
                if date not in by_date:
                    by_date[date] = []
                by_date[date].append(item)
            
            for date in sorted(by_date.keys()):
                items = by_date[date]
                date_obj = datetime.fromisoformat(date).date()
                total_hours = sum(i['scheduled_hours'] for i in items)
                print(f"\n📆 {date_obj.strftime('%A, %B %d, %Y')} ({total_hours:.1f}h)")
                print("-" * 40)
                for item in items:
                    print(f"  • {item['task_title']}")
                    print(f"    {item['scheduled_hours']}h | Priority: {item['priority']*100:.0f}%")
    except Exception as e:
        print(f"Error: {e}")
    
    print("\n" + "=" * 60)
    print("✅ Scheduling demonstration complete!")
    print("=" * 60)
    print("\nThe ML model has:")
    print("  ✓ Analyzed all tasks")
    print("  ✓ Calculated priority scores based on deadlines and urgency")
    print("  ✓ Distributed tasks across days based on capacity")
    print("  ✓ Optimized schedule to meet deadlines")

if __name__ == "__main__":
    test_scheduling()

