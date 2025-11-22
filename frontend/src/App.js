import React, { useEffect, useState } from 'react';
import axios from 'axios';
import './styles.css';
import AdminDashboard from './AdminDashboard';

const API = process.env.REACT_APP_API || 'http://localhost:4000';

function App() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [schedule, setSchedule] = useState(null);
  const [capabilities, setCapabilities] = useState([]);
  const [activeView, setActiveView] = useState('tasks'); // 'tasks', 'schedule', 'capabilities', 'import', 'board', 'calendar'
  const [showPrioritized, setShowPrioritized] = useState(false);
  const [calendarMode, setCalendarMode] = useState('week'); // 'week' | 'day'
  const [calendarStart, setCalendarStart] = useState(() => {
    const d = new Date();
    d.setHours(0,0,0,0);
    const day = d.getDay();
    const diff = (day === 0 ? -6 : 1) - day;
    const start = new Date(d);
    start.setDate(d.getDate() + diff);
    return start;
  });
  const [dragTask, setDragTask] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    due_date: '',
    estimated_effort_hours: 1,
    tags: '',
    project_name: ''
  });
  const [loginForm, setLoginForm] = useState({ name: '', email: '', password: '' });
  const [isLogin, setIsLogin] = useState(true);
  const [msg, setMsg] = useState('');

  // Presentability additions
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all|todo|in_progress|completed
  const [tagFilter, setTagFilter] = useState('');
  const [sortBy, setSortBy] = useState('due'); // due|priority|title
  const [dashboard, setDashboard] = useState(null);
  const [showDashboardLoader, setShowDashboardLoader] = useState(false);
  const [overrideModal, setOverrideModal] = useState({
    open: false,
    user: null,
    capabilityType: '',
    value: '',
    confidence: ''
  });
  const [trainingStatus, setTrainingStatus] = useState({
    status: 'idle',
    startedAt: null,
    finishedAt: null,
    exitCode: null,
    logs: []
  });
  const [pollingTraining, setPollingTraining] = useState(false);

  useEffect(() => {
    const t = localStorage.getItem('tm_token');
    const u = localStorage.getItem('tm_user');
    if (t) {
      setToken(t);
      // Always fetch fresh user info to ensure role is up to date
      axios.get(API + '/api/user/me', {
        headers: { Authorization: 'Bearer ' + t }
      }).then(r => {
        if (r.data) {
          const updatedUser = { 
            id: r.data.id, 
            name: r.data.name, 
            email: r.data.email, 
            role: r.data.role || 'user' 
          };
          localStorage.setItem('tm_user', JSON.stringify(updatedUser));
          setUser(updatedUser);
          console.log('User role loaded:', updatedUser.role); // Debug log
        } else if (u) {
          // Fallback to cached user if API fails
          const parsed = JSON.parse(u);
          if (!parsed.role) parsed.role = 'user';
          setUser(parsed);
          console.log('Using cached user, role:', parsed.role); // Debug log
        }
      }).catch((err) => {
        console.error('Failed to fetch user role:', err); // Debug log
        // Fallback to cached user if API fails
        if (u) {
          const parsed = JSON.parse(u);
          if (!parsed.role) parsed.role = 'user';
          setUser(parsed);
        }
      });
      fetchTasks(t);
      fetchCapabilities(t);
      fetchTrainingStatus(t);
    }
  }, []);

  async function loadDashboardData(currentToken = token) {
    if (!currentToken) return;
    setShowDashboardLoader(true);
    try {
      const r = await axios.get(API + '/api/overview', { headers: { Authorization: 'Bearer ' + currentToken }});
      setDashboard(r.data.metrics || []);
    } catch(e){
      setMsg('Error loading dashboard');
    } finally {
      setShowDashboardLoader(false);
    }
  }

  async function fetchTrainingStatus(currentToken = token) {
    if (!currentToken) return;
    try {
      const r = await axios.get(API + '/api/ml/retrain/status', {
        headers: { Authorization: 'Bearer ' + currentToken }
      });
      const status = r.data.status || 'idle';
      setTrainingStatus({
        status,
        startedAt: r.data.startedAt || null,
        finishedAt: r.data.finishedAt || null,
        exitCode: typeof r.data.exitCode === 'number' ? r.data.exitCode : null,
        logs: r.data.logs || []
      });
      if (status === 'running' && !pollingTraining) {
        setPollingTraining(true);
      }
      if (status !== 'running' && pollingTraining) {
        setPollingTraining(false);
      }
    } catch (e) {
      // ignore errors for non-admin accounts
    }
  }

  useEffect(() => {
    if (!pollingTraining) return;
    const interval = setInterval(() => {
      fetchTrainingStatus(token);
    }, 4000);
    return () => clearInterval(interval);
  }, [pollingTraining, token]);

  function openCapabilityModal(userInfo, capability) {
    setOverrideModal({
      open: true,
      user: userInfo,
      capabilityType: capability?.type || '',
      value: capability && typeof capability.value !== 'undefined' && capability.value !== null ? String(capability.value) : '',
      confidence: capability && typeof capability.confidence !== 'undefined' && capability.confidence !== null ? String(capability.confidence) : ''
    });
  }

  function closeCapabilityModal() {
    setOverrideModal({
      open: false,
      user: null,
      capabilityType: '',
      value: '',
      confidence: ''
    });
  }

  async function handleCapabilityOverride() {
    if (!overrideModal.user) return;
    const type = (overrideModal.capabilityType || '').trim();
    if (!type) {
      setMsg('Capability type is required');
      return;
    }
    const valueNum = parseFloat(overrideModal.value);
    if (Number.isNaN(valueNum)) {
      setMsg('Enter a numeric value');
      return;
    }
    const payload = {
      user_id: overrideModal.user.id,
      capability_type: type,
      value: valueNum
    };
    if (overrideModal.confidence !== '') {
      const confNum = parseFloat(overrideModal.confidence);
      if (Number.isNaN(confNum)) {
        setMsg('Confidence must be numeric');
        return;
      }
      payload.confidence = confNum;
    }
    try {
      await axios.post(API + '/api/capabilities/override', payload, {
        headers: { Authorization: 'Bearer ' + token }
      });
      setMsg('Capability updated');
      closeCapabilityModal();
      loadDashboardData(token);
      fetchTrainingStatus(token);
    } catch(e) {
      setMsg('Error updating capability');
    }
  }

  async function startRetraining() {
    if (!token) { setMsg('Login required'); return; }
    try {
      const r = await axios.post(API + '/api/ml/retrain', {}, {
        headers: { Authorization: 'Bearer ' + token }
      });
      setMsg('Retraining started');
      setTrainingStatus(prev => ({
        ...prev,
        status: r.data.status || 'running',
        startedAt: r.data.startedAt || new Date().toISOString(),
        finishedAt: null,
        exitCode: null
      }));
      setPollingTraining(true);
    } catch (e) {
      const code = e.response?.data?.error;
      if (code === 'already_running') {
        setMsg('Training is already running');
        setPollingTraining(true);
        fetchTrainingStatus(token);
      } else {
        setMsg('Error starting training');
      }
    }
  }

  async function handleAuth() {
    try {
      const endpoint = isLogin ? '/api/login' : '/api/register';
      const payload = isLogin 
        ? { email: loginForm.email, password: loginForm.password }
        : loginForm;
      
      const r = await axios.post(API + endpoint, payload);
      const userData = r.data.user || {};
      // Ensure role is set (default to 'user' if missing)
      if (!userData.role) {
        userData.role = 'user';
      }
      setToken(r.data.token);
      setUser(userData);
      localStorage.setItem('tm_token', r.data.token);
      localStorage.setItem('tm_user', JSON.stringify(userData));
      console.log('Login successful, user role:', userData.role); // Debug
      fetchTasks(r.data.token);
      fetchCapabilities(r.data.token);
      fetchTrainingStatus(r.data.token);
      setMsg('Success!');
    } catch (e) {
      setMsg('Error: ' + (e.response?.data?.error || e.message));
    }
  }

  async function logout() {
    try {
      await axios.post(API + '/api/logout', {}, { headers: { Authorization: 'Bearer ' + token } });
    } catch (e) {}
    setToken(null);
    setUser(null);
    localStorage.removeItem('tm_token');
    localStorage.removeItem('tm_user');
    setTasks([]);
    setSchedule(null);
    setCapabilities([]);
    setDashboard(null);
    setTrainingStatus({
      status: 'idle',
      startedAt: null,
      finishedAt: null,
      exitCode: null,
      logs: []
    });
    setPollingTraining(false);
  }

  async function fetchTasks(t, prioritized = false) {
    try {
      const params = prioritized ? { prioritized: 'true' } : {};
      const r = await axios.get(API + '/api/tasks', {
        headers: { Authorization: 'Bearer ' + t },
        params
      });
      setTasks(r.data);
    } catch (e) {
      console.log(e);
      setMsg('Error fetching tasks');
    }
  }

  async function fetchCapabilities(t) {
    try {
      const r = await axios.get(API + '/api/capabilities', {
        headers: { Authorization: 'Bearer ' + t }
      });
      setCapabilities(r.data);
    } catch (e) {
      console.log(e);
    }
  }

  async function fetchSchedule(period = 'daily') {
    try {
      const r = await axios.get(API + '/api/schedule', {
        headers: { Authorization: 'Bearer ' + token },
        params: { period }
      });
      setSchedule(r.data);
    } catch (e) {
      setMsg('Error fetching schedule');
    }
  }

  // Presentability: filtering/sorting
  function filteredAndSortedTasks() {
    let list = tasks || [];
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      list = list.filter(t => (t.title||'').toLowerCase().includes(q) || (t.description||'').toLowerCase().includes(q));
    }
    if (statusFilter !== 'all') {
      list = list.filter(t => t.status === statusFilter);
    }
    if (tagFilter.trim()) {
      const tg = tagFilter.toLowerCase();
      list = list.filter(t => (t.tags||[]).some(x => (x||'').toLowerCase().includes(tg)));
    }
    if (sortBy === 'priority') {
      list = [...list].sort((a,b)=>(b.priority_score||0)-(a.priority_score||0));
    } else if (sortBy === 'title') {
      list = [...list].sort((a,b)=> (a.title||'').localeCompare(b.title||''));
    } else {
      list = [...list].sort((a,b)=>{
        const ad = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const bd = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return ad - bd;
      });
    }
    return list;
  }

  // Kanban drag & drop
  function handleDragStart(task) {
    setDragTask(task);
  }
  function handleDragOver(e) {
    e.preventDefault();
  }
  async function handleDrop(newStatus) {
    if (!dragTask || dragTask.status === newStatus) return;
    try{
      await axios.put(API + `/api/tasks/${dragTask.id}`, { status: newStatus }, {
        headers: { Authorization: 'Bearer ' + token }
      });
      setMsg(`Moved "${dragTask.title}" to ${newStatus}`);
      fetchTasks(token, showPrioritized);
    }catch(e){
      setMsg('Error moving task');
    }finally{
      setDragTask(null);
    }
  }

  async function addTask() {
    if (!token) { setMsg('Please login'); return; }
    try {
      const payload = {
        ...form,
        tags: (form.tags || '').split(',').map(s => s.trim()).filter(Boolean),
        due_date: form.due_date || null
      };
      await axios.post(API + '/api/tasks', payload, {
        headers: { Authorization: 'Bearer ' + token }
      });
      setMsg('Task created!');
      setForm({ title: '', description: '', due_date: '', estimated_effort_hours: 1, tags: '', project_name: '' });
      fetchTasks(token, showPrioritized);
    } catch (e) {
      setMsg('Error: ' + (e.response?.data?.error || e.message));
    }
  }

  async function completeTask(taskId, actualHours) {
    try {
      await axios.post(API + `/api/tasks/${taskId}/complete`, {
        actual_hours: actualHours || null
      }, {
        headers: { Authorization: 'Bearer ' + token }
      });
      setMsg('Task completed! System learning from this...');
      fetchTasks(token, showPrioritized);
      fetchCapabilities(token);
    } catch (e) {
      setMsg('Error completing task');
    }
  }

  async function deleteTask(taskId) {
    try {
      await axios.delete(API + `/api/tasks/${taskId}`, {
        headers: { Authorization: 'Bearer ' + token }
      });
      fetchTasks(token, showPrioritized);
      setMsg('Task deleted');
    } catch (e) {
      setMsg('Error deleting task');
    }
  }

  if (!token) {
    return (
      <div className="app">
        <div className="auth-container">
          <h1>TaskMate</h1>
          <p className="subtitle">AI-Powered Task Management</p>
          <div className="auth-form">
            <div className="auth-tabs">
              <button className={isLogin ? 'active' : ''} onClick={() => setIsLogin(true)}>Login</button>
              <button className={!isLogin ? 'active' : ''} onClick={() => setIsLogin(false)}>Register</button>
            </div>
            {!isLogin && (
              <input
                placeholder="Name"
                value={loginForm.name}
                onChange={e => setLoginForm({ ...loginForm, name: e.target.value })}
              />
            )}
            <input
              type="email"
              placeholder="Email"
              value={loginForm.email}
              onChange={e => setLoginForm({ ...loginForm, email: e.target.value })}
            />
            <input
              type="password"
              placeholder="Password"
              value={loginForm.password}
              onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
            />
            <button className="btn-primary" onClick={handleAuth}>
              {isLogin ? 'Login' : 'Register'}
            </button>
            {msg && <p className="message">{msg}</p>}
          </div>
        </div>
      </div>
    );
  }

  const listToRender = filteredAndSortedTasks();

  return (
    <div className="app">
      <header className="header">
        <h1>TaskMate</h1>
        <div className="header-actions">
          <span className="user-name">{user?.name}</span>
          <button className="btn-secondary" onClick={logout}>Logout</button>
        </div>
      </header>

      <nav className="nav-tabs">
        <button
          className={activeView === 'tasks' ? 'active' : ''}
          onClick={() => setActiveView('tasks')}
        >
          Tasks
        </button>
        <button
          className={activeView === 'schedule' ? 'active' : ''}
          onClick={() => {
            setActiveView('schedule');
            fetchSchedule('daily');
          }}
        >
          Schedule
        </button>
        <button
          className={activeView === 'capabilities' ? 'active' : ''}
          onClick={() => {
            setActiveView('capabilities');
            fetchCapabilities(token);
          }}
        >
          My Capabilities
        </button>
        <button
          className={activeView === 'import' ? 'active' : ''}
          onClick={() => setActiveView('import')}
        >
          Import Project
        </button>
        <button
          className={activeView === 'board' ? 'active' : ''}
          onClick={() => setActiveView('board')}
        >
          Board
        </button>
        <button
          className={activeView === 'calendar' ? 'active' : ''}
          onClick={() => { setActiveView('calendar'); fetchSchedule('weekly'); }}
        >
          Calendar
        </button>
        {(user?.role === 'admin' || user?.email === 'admin@company.com') && (
          <button
            className={activeView === 'admin' ? 'active' : ''}
            onClick={() => setActiveView('admin')}
          >
            Admin
          </button>
        )}
      </nav>

      <main className="main-content">
        {activeView === 'admin' && (user?.role === 'admin' || user?.email === 'admin@company.com') && (
          <AdminDashboard token={token} apiBase={API} />
        )}
        {activeView === 'admin' && user?.role !== 'admin' && user?.email !== 'admin@company.com' && (
          <div className="info-text">
            You do not have permission to view this page.
          </div>
        )}
        {activeView === 'tasks' && (
          <div className="tasks-view">
            <div className="task-form-card">
              <h2>Create New Task</h2>
              <input
                placeholder="Task Title"
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
              />
              <textarea
                placeholder="Description"
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                rows="3"
              />
              <div className="form-row">
                <input
                  type="date"
                  placeholder="Due Date"
                  value={form.due_date}
                  onChange={e => setForm({ ...form, due_date: e.target.value })}
                />
                <input
                  type="number"
                  placeholder="Estimated Hours"
                  value={form.estimated_effort_hours}
                  onChange={e => setForm({ ...form, estimated_effort_hours: parseFloat(e.target.value) || 1 })}
                  step="0.5"
                  min="0.5"
                />
              </div>
              <input
                placeholder="Tags (comma-separated, e.g., dev, urgent, research)"
                value={form.tags}
                onChange={e => setForm({ ...form, tags: e.target.value })}
              />
              <input
                placeholder="Project Name (optional)"
                value={form.project_name}
                onChange={e => setForm({ ...form, project_name: e.target.value })}
              />
              <button className="btn-primary" onClick={addTask}>Add Task</button>
            </div>

            <div className="tasks-controls">
              <div style={{display:'flex', gap:'0.5rem', flexWrap:'wrap'}}>
                <input placeholder="Search..." value={searchText} onChange={e=>setSearchText(e.target.value)} style={{flex:'1 1 200px'}} />
                <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
                  <option value="all">All Status</option>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
                <input placeholder="Filter by tag" value={tagFilter} onChange={e=>setTagFilter(e.target.value)} style={{flex:'1 1 160px'}} />
                <select value={sortBy} onChange={e=>setSortBy(e.target.value)}>
                  <option value="due">Sort by Due</option>
                  <option value="priority">Sort by Priority</option>
                  <option value="title">Sort by Title</option>
                </select>
                <label style={{display:'flex', alignItems:'center', gap:'0.35rem'}}>
                  <input
                    type="checkbox"
                    checked={showPrioritized}
                    onChange={e => {
                      setShowPrioritized(e.target.checked);
                      fetchTasks(token, e.target.checked);
                    }}
                  />
                  Show AI-Prioritized
                </label>
              </div>
            </div>

            <div className="tasks-list">
              <h2>{showPrioritized ? 'AI-Prioritized Tasks' : 'All Tasks'}</h2>
              {listToRender.length === 0 ? (
                <p className="empty-state">No tasks match your filters.</p>
              ) : (
                listToRender.map(task => (
                  <div key={task.id} className="task-card">
                    <div className="task-header">
                      <h3>{task.title}</h3>
                      {typeof task.priority_score === 'number' && (
                        <span
                          className="priority-badge"
                          style={{
                            backgroundColor: (task.priority_score > 0.7)
                              ? '#ffe5e5'   // light red tint
                              : (task.priority_score > 0.4)
                                ? '#fff4db' // light amber tint
                                : '#e7f7e7',// light green tint
                            color: (task.priority_score > 0.7)
                              ? '#c62828'   // deep red text
                              : (task.priority_score > 0.4)
                                ? '#b26a00' // deep amber text
                                : '#2e7d32' // deep green text
                          }}
                        >
                          Priority: {(task.priority_score * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <p className="task-description">{task.description}</p>
                    <div className="task-meta">
                      {task.due_date && (
                        <span>Due: {new Date(task.due_date).toLocaleDateString()}</span>
                      )}
                      <span>Est: {task.estimated_effort_hours}h</span>
                      <span className={`status-badge status-${task.status}`}>{task.status}</span>
                      {task.tags && task.tags.length > 0 && (
                        <div className="tags">
                          {task.tags.map((tag, i) => (
                            <span key={i} className="tag">{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    {task.status !== 'completed' && (
                      <div className="task-actions">
                        <input
                          type="number"
                          placeholder="Actual hours"
                          step="0.5"
                          min="0.5"
                          style={{ width: '120px', marginRight: '8px' }}
                          onKeyPress={e => {
                            if (e.key === 'Enter') {
                              completeTask(task.id, parseFloat(e.target.value));
                            }
                          }}
                        />
                        <button className="btn-success" onClick={() => completeTask(task.id)}>
                          Complete
                        </button>
                        <button className="btn-danger" onClick={() => deleteTask(task.id)}>
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeView === 'schedule' && (
          <div className="schedule-view">
            <div className="schedule-controls">
              <button
                className={schedule?.period === 'daily' ? 'active' : ''}
                onClick={() => fetchSchedule('daily')}
              >
                Daily Schedule
              </button>
              <button
                className={schedule?.period === 'weekly' ? 'active' : ''}
                onClick={() => fetchSchedule('weekly')}
              >
                Weekly Schedule
              </button>
            </div>
            {schedule ? (
              <div>
                <div className="schedule-summary">
                  <p>Total Scheduled: {schedule.total_hours.toFixed(1)} hours</p>
                  <p>Your Daily Capacity: {schedule.user_daily_capacity.toFixed(1)} hours</p>
                </div>
                <div className="schedule-list">
                  {schedule.schedule.map((item, idx) => (
                    <div key={idx} className="schedule-item">
                      <div className="schedule-date">
                        {new Date(item.scheduled_date).toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </div>
                      <div className="schedule-task">
                        <strong>{item.task_title}</strong>
                        <span>{item.scheduled_hours}h</span>
                        <span className="priority-indicator" style={{
                          opacity: item.priority
                        }}>
                          Priority: {(item.priority * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p>Loading schedule...</p>
            )}
          </div>
        )}

        {activeView === 'capabilities' && (
          <div className="capabilities-view">
            <h2>Your Learned Capabilities</h2>
            <p className="info-text">
              The AI system learns your working patterns and capabilities from your task completions.
            </p>
            {capabilities.length === 0 ? (
              <p className="empty-state">
                No capabilities learned yet. Complete some tasks to start learning!
              </p>
            ) : (
              <div className="capabilities-list">
                {capabilities.map((cap, idx) => (
                  <div key={idx} className="capability-card">
                    <h3>{cap.capability_type.replace(/_/g, ' ').toUpperCase()}</h3>
                    <div className="capability-value">
                      Value: <strong>{cap.value.toFixed(2)}</strong>
                    </div>
                    <div className="capability-confidence">
                      Confidence: {(cap.confidence * 100).toFixed(0)}%
                    </div>
                    {cap.capability_type === 'speed_multiplier' && (
                      <p className="capability-explanation">
                        {cap.value < 0.9 ? 'You work faster than average!' :
                         cap.value > 1.1 ? 'You take more time than estimated (which is fine!)' :
                         'You work at average speed'}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeView === 'import' && (
          <div className="import-view">
            <h2>Import Previous Project</h2>
            <p className="info-text">
              Import data from a previous project to help the AI learn your working patterns.
            </p>
            <div className="import-form">
              <input placeholder="Project Name" id="import-project-name" />
              <input type="date" placeholder="Start Date" id="import-start-date" />
              <input type="date" placeholder="End Date" id="import-end-date" />
              <textarea
                placeholder='Tasks JSON: [{"title":"Task 1","estimated_hours":2,"actual_hours":1.5,"completed":true,"tags":["dev"]}, ...]'
                rows="10"
                id="import-tasks"
              />
              <button
                className="btn-primary"
                onClick={async () => {
                  try {
                    const projectName = document.getElementById('import-project-name').value;
                    const startDate = document.getElementById('import-start-date').value;
                    const endDate = document.getElementById('import-end-date').value;
                    const tasksJson = document.getElementById('import-tasks').value;
                    const tasksData = JSON.parse(tasksJson);
                    
                    await axios.post(API + '/api/projects/import', {
                      project_name: projectName,
                      tasks_data: tasksData,
                      start_date: startDate,
                      end_date: endDate
                    }, {
                      headers: { Authorization: 'Bearer ' + token }
                    });
                    
                    setMsg('Project imported successfully!');
                    fetchCapabilities(token);
                  } catch (e) {
                    setMsg('Error: ' + (e.response?.data?.error || e.message));
                  }
                }}
              >
                Import Project
              </button>
            </div>
          </div>
        )}

        {activeView === 'board' && (
          <div className="board-view">
            <div className="board-columns">
              {['todo','in_progress','completed'].map(col => (
                <div
                  key={col}
                  className={`board-column board-${col}`}
                  onDragOver={handleDragOver}
                  onDrop={()=>handleDrop(col)}
                >
                  <div className="board-column-header">
                    {col === 'todo' ? 'To Do' : col === 'in_progress' ? 'In Progress' : 'Completed'}
                    <span className="board-count">
                      {(tasks || []).filter(t => t.status === (col === 'in_progress' ? 'in_progress' : col)).length}
                    </span>
                  </div>
                  <div className="board-column-body">
                    {(tasks || []).filter(t => t.status === (col === 'in_progress' ? 'in_progress' : col)).map(t => (
                      <div
                        key={t.id}
                        className="board-card"
                        draggable
                        onDragStart={()=>handleDragStart(t)}
                        title="Drag to another column to change status"
                      >
                        <div className="board-card-title">{t.title}</div>
                        <div className="board-card-meta">
                          {t.due_date && <span>Due: {new Date(t.due_date).toLocaleDateString()}</span>}
                          <span>Est: {t.estimated_effort_hours}h</span>
                          {typeof t.priority_score === 'number' && (
                            <span>Priority: {(t.priority_score*100).toFixed(0)}%</span>
                          )}
                        </div>
                        {t.tags && t.tags.length > 0 && (
                          <div className="board-card-tags">
                            {t.tags.map((tag,i)=><span key={i} className="tag">{tag}</span>)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeView === 'calendar' && (
          <div className="calendar-view">
            <div className="calendar-controls">
              <div className="calendar-mode">
                <button className={calendarMode==='week'?'active':''} onClick={()=>setCalendarMode('week')}>Week</button>
                <button className={calendarMode==='day'?'active':''} onClick={()=>setCalendarMode('day')}>Day</button>
              </div>
              <div className="calendar-nav">
                <button onClick={()=>{
                  const s = new Date(calendarStart);
                  s.setDate(s.getDate() - (calendarMode==='week'?7:1));
                  setCalendarStart(s);
                }}>{'<'}</button>
                <div className="calendar-range">
                  {calendarMode==='week'
                    ? `${new Date(calendarStart).toLocaleDateString()} - ${new Date(new Date(calendarStart).getTime()+6*24*3600*1000).toLocaleDateString()}`
                    : `${new Date(calendarStart).toLocaleDateString()}`
                  }
                </div>
                <button onClick={()=>{
                  const s = new Date(calendarStart);
                  s.setDate(s.getDate() + (calendarMode==='week'?7:1));
                  setCalendarStart(s);
                }}>{'>'}</button>
              </div>
            </div>
            {calendarMode==='week' ? (
              <div className="calendar-grid week">
                {Array.from({length:7}).map((_,i)=>{
                  const dayDate = new Date(calendarStart.getTime()+i*24*3600*1000);
                  dayDate.setHours(0,0,0,0);
                  const items = (tasks||[]).filter(t=>{
                    const d = t.scheduled_date ? new Date(t.scheduled_date) : (t.due_date ? new Date(t.due_date) : null);
                    if (!d) return false;
                    d.setHours(0,0,0,0);
                    return d.getTime() === dayDate.getTime();
                  });
                  return (
                    <div key={i} className="calendar-day">
                      <div className="calendar-day-header">
                        {dayDate.toLocaleDateString('en-US',{weekday:'short', month:'short', day:'numeric'})}
                        <span className="calendar-day-count">{items.length}</span>
                      </div>
                      <div className="calendar-day-body">
                        {items.map(item=>(
                          <div key={item.id} className="calendar-item" title={item.description}>
                            <div className="calendar-item-title">{item.title}</div>
                            <div className="calendar-item-meta">
                              {(item.estimated_effort_hours||1)}h {typeof item.priority_score==='number' && ` • ${(item.priority_score*100).toFixed(0)}%`}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="calendar-grid day">
                <div className="calendar-day full">
                  <div className="calendar-day-header">
                    {new Date(calendarStart).toLocaleDateString('en-US',{weekday:'long', month:'short', day:'numeric'})}
                  </div>
                  <div className="calendar-day-body">
                    {(tasks||[]).filter(t=>{
                      const d = t.scheduled_date ? new Date(t.scheduled_date) : (t.due_date ? new Date(t.due_date) : null);
                      if (!d) return false;
                      d.setHours(0,0,0,0);
                      const s = new Date(calendarStart); s.setHours(0,0,0,0);
                      return d.getTime() === s.getTime();
                    }).map(item=>(
                      <div key={item.id} className="calendar-item" title={item.description}>
                        <div className="calendar-item-title">{item.title}</div>
                        <div className="calendar-item-meta">
                          {(item.estimated_effort_hours||1)}h {typeof item.priority_score==='number' && ` • ${(item.priority_score*100).toFixed(0)}%`}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}


        {msg && (
          <div className="message-toast" onClick={() => setMsg('')}>
            {msg}
          </div>
        )}

        {overrideModal.open && (
          <div className="modal-overlay" onClick={() => closeCapabilityModal()}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <h3>{overrideModal.capabilityType ? 'Override Capability' : 'Add Capability'}</h3>
              <p className="info-text" style={{marginTop:'0.25rem'}}>
                Update capability values for {overrideModal.user?.name}.
              </p>
              <label style={{display:'block', marginTop:'1rem', fontWeight:500}}>
                Capability Type
                <input
                  value={overrideModal.capabilityType}
                  onChange={e => setOverrideModal(modal => ({ ...modal, capabilityType: e.target.value }))}
                  placeholder="e.g., speed_multiplier"
                />
              </label>
              <label style={{display:'block', marginTop:'1rem', fontWeight:500}}>
                Value
                <input
                  type="number"
                  step="0.05"
                  value={overrideModal.value}
                  onChange={e => setOverrideModal(modal => ({ ...modal, value: e.target.value }))}
                  placeholder="e.g., 1.05"
                />
              </label>
              <label style={{display:'block', marginTop:'1rem', fontWeight:500}}>
                Confidence (0-1, optional)
                <input
                  type="number"
                  step="0.05"
                  value={overrideModal.confidence}
                  onChange={e => setOverrideModal(modal => ({ ...modal, confidence: e.target.value }))}
                  placeholder="0.70"
                />
              </label>
              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => closeCapabilityModal()}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={handleCapabilityOverride}>
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
