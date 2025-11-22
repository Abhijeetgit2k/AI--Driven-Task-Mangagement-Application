# Demo Employee Accounts

## Login Credentials

**All employees use the same password:** `demo123`

---

## Employee List

### 1. Alice Johnson - Senior Developer
- **Email:** `alice@company.com`
- **Password:** `demo123`
- **Profile:** Fast developer, works 1.2x faster on dev tasks
- **Tasks:** 8-12 tasks (mix of completed/pending)

### 2. Bob Smith - Data Scientist
- **Email:** `bob@company.com`
- **Password:** `demo123`
- **Profile:** Careful researcher, takes more time on research tasks
- **Tasks:** 8-12 tasks (mix of completed/pending)

### 3. Carol Williams - Product Manager
- **Email:** `carol@company.com`
- **Password:** `demo123`
- **Profile:** Balanced worker, matches estimates well
- **Tasks:** 8-12 tasks (mix of completed/pending)

### 4. David Brown - UI/UX Designer
- **Email:** `david@company.com`
- **Password:** `demo123`
- **Profile:** Fast designer, slightly faster than average
- **Tasks:** 8-12 tasks (mix of completed/pending)

### 5. Emma Davis - QA Engineer
- **Email:** `emma@company.com`
- **Password:** `demo123`
- **Profile:** Takes more time, thorough on testing
- **Tasks:** 8-12 tasks (mix of completed/pending)

### 6. Frank Miller - DevOps Engineer
- **Email:** `frank@company.com`
- **Password:** `demo123`
- **Profile:** Fast on dev tasks, slower on research
- **Tasks:** 8-12 tasks (mix of completed/pending)

### 7. Grace Wilson - Marketing Manager
- **Email:** `grace@company.com`
- **Password:** `demo123`
- **Profile:** Takes more time, better at research tasks
- **Tasks:** 8-12 tasks (mix of completed/pending)

### 8. Henry Taylor - Backend Developer
- **Email:** `henry@company.com`
- **Password:** `demo123`
- **Profile:** Very fast on dev tasks (1.25x), slower on research
- **Tasks:** 8-12 tasks (mix of completed/pending)

### 9. Ivy Anderson - Technical Writer
- **Email:** `ivy@company.com`
- **Password:** `demo123`
- **Profile:** Balanced, better at research tasks
- **Tasks:** 8-12 tasks (mix of completed/pending)

### 10. Jack Martinez - Full Stack Developer
- **Email:** `jack@company.com`
- **Password:** `demo123`
- **Profile:** Fast multitasker, good at dev tasks
- **Tasks:** 8-12 tasks (mix of completed/pending)

---

## What Each Employee Has

✅ **8-12 tasks** (mix of completed and pending)
- Various task types: dev, research, design, writing, etc.
- Different due dates (some past, some future)
- Different priorities
- Tagged appropriately

✅ **Completion history** for ML learning
- 60% of tasks are completed
- Actual hours reflect each employee's working pattern
- Historical data for the ML system to learn from

✅ **Learned capabilities**
- Speed multiplier based on their profile
- Task type preferences (dev vs research)
- Confidence scores

✅ **Project history**
- Demo project with completion statistics
- Helps ML system understand past performance

---

## How to Use for Demo

1. **Run the seed script:**
   ```powershell
   cd C:\Users\Admin\Downloads\taskmate_project\backend
   npm run seed
   ```

2. **Login as any employee:**
   - Use their email and password `demo123`
   - Each employee will see their own tasks

3. **Show different capabilities:**
   - Login as Alice (fast developer) vs Bob (careful researcher)
   - Show how AI prioritizes differently based on learned patterns
   - View "My Capabilities" to see what the system learned

4. **Demonstrate features:**
   - View AI-prioritized tasks
   - See auto-generated schedules
   - Complete tasks to show learning
   - Compare different employees' capabilities

---

## Sample Data Includes

- **Task Types:** Development, Research, Design, Writing, DevOps, Marketing
- **Task Status:** Mix of completed (60%) and pending (40%)
- **Due Dates:** Range from 5 days ago to 30 days in future
- **Projects:** Various project names (Payment System, API Integration, etc.)
- **Tags:** dev, urgent, research, design, writing, etc.

---

## Quick Demo Scenarios

### Scenario 1: Fast Developer (Alice)
- Login: `alice@company.com` / `demo123`
- Show: Tasks completed faster than estimated
- View: Capabilities showing 1.2x speed on dev tasks

### Scenario 2: Careful Researcher (Bob)
- Login: `bob@company.com` / `demo123`
- Show: Research tasks take more time
- View: Capabilities showing preference for research

### Scenario 3: Compare Schedules
- Login as different employees
- Show: How AI schedules differently based on learned capacity
- Demonstrate: Priority differences based on user patterns

---

**Note:** After running the seed, the database will be reset and all previous data will be deleted. This is intentional for demo purposes.

