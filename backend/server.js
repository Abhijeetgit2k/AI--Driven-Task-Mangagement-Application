const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { sequelize, User, Task, TaskHistory, UserBehavior, UserCapability, ProjectHistory } = require('./models');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const { spawn } = require('child_process');
const path = require('path');
const { Op } = require('sequelize');

const JWT_SECRET = process.env.JWT_SECRET || 'changeme';
const ML_SERVICE = process.env.ML_URL || 'http://localhost:8000';
const PYTHON_BIN = process.env.PYTHON_BIN || process.env.PYTHON || 'python';

let trainingJob = {
  process: null,
  status: 'idle',
  startedAt: null,
  finishedAt: null,
  logs: [],
  exitCode: null
};

function resetTrainingJob() {
  trainingJob.process = null;
  trainingJob.status = 'idle';
  trainingJob.startedAt = null;
  trainingJob.finishedAt = null;
  trainingJob.logs = [];
  trainingJob.exitCode = null;
}

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Simple auth (register/login)
app.post('/api/register', async (req,res) => {
  const { name, email, password } = req.body;
  if(!name||!email||!password) return res.status(400).json({error:'missing'});
  try{
    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({name,email,hashed_password:hash, role: 'user'});
    const token = jwt.sign({id:user.id,email:user.email}, JWT_SECRET, {expiresIn:'7d'});
    res.json({token, user:{id:user.id,name:user.name,email:user.email,role:user.role}});
  }catch(e){res.status(500).json({error:e.message})}
});

app.post('/api/login', async (req,res)=>{
  const { email, password } = req.body;
  const user = await User.findOne({ where: { email }});
  if(!user) return res.status(401).json({error:'invalid'});
  const ok = await bcrypt.compare(password, user.hashed_password);
  if(!ok) return res.status(401).json({error:'invalid'});
  const token = jwt.sign({id:user.id,email:user.email}, JWT_SECRET, {expiresIn:'7d'});
  res.json({token, user:{id:user.id,name:user.name,email:user.email,role:user.role}});
});

// Middleware
async function auth(req,res,next){
  const h = req.headers.authorization;
  if(!h) return res.status(401).json({error:'no token'});
  const token = h.split(' ')[1];
  try{
    const payload = jwt.verify(token, JWT_SECRET);
    const userRecord = await User.findByPk(payload.id);
    if(!userRecord) return res.status(401).json({error:'invalid token'});
    req.user = { id: userRecord.id, email: userRecord.email, role: userRecord.role || 'user' };
    next();
  }catch(e){res.status(401).json({error:'invalid token'})}
}

// Tasks CRUD
app.post('/api/tasks', auth, async (req,res)=>{
  const { title, description, due_date, estimated_effort_hours, tags, project_name } = req.body;
  const task = await Task.create({
    title, description, due_date, estimated_effort_hours: estimated_effort_hours||1, tags: tags||[], created_by: req.user.id, project_name: project_name||null
  });
  // Call ML service for prediction and prioritization
  try {
    const mlResponse = await axios.post(`${ML_SERVICE}/predict`, { 
      task: { ...task.toJSON(), user_id: req.user.id } 
    });
    if (mlResponse.data.priority_score) {
      await task.update({ priority_score: mlResponse.data.priority_score });
    }
  } catch(e) { console.log('ML prediction failed:', e.message); }
  res.json(task);
});

app.get('/api/tasks', auth, async (req,res)=>{
  const { prioritized, scheduled } = req.query;
  let tasks = await Task.findAll({ where: { created_by: req.user.id } });
  
  if (prioritized === 'true' || scheduled === 'true') {
    try {
      const mlResponse = await axios.post(`${ML_SERVICE}/prioritize_and_schedule`, {
        tasks: tasks.map(t => t.toJSON()),
        user_id: req.user.id
      });
      if (mlResponse.data.prioritized_tasks) {
        tasks = mlResponse.data.prioritized_tasks.map(pt => {
          const task = tasks.find(t => t.id === pt.id);
          if (task) {
            task.priority_score = pt.priority_score;
            task.scheduled_date = pt.scheduled_date;
          }
          return task;
        }).filter(Boolean);
      }
    } catch(e) { console.log('ML prioritization failed:', e.message); }
  }
  
  // Sort by priority if requested
  if (prioritized === 'true') {
    tasks.sort((a, b) => (b.priority_score || 0) - (a.priority_score || 0));
  } else {
    tasks.sort((a, b) => {
      if (a.due_date && b.due_date) return new Date(a.due_date) - new Date(b.due_date);
      if (a.due_date) return -1;
      if (b.due_date) return 1;
      return 0;
    });
  }
  
  res.json(tasks);
});

app.put('/api/tasks/:id', auth, async (req,res)=>{
  const t = await Task.findByPk(req.params.id);
  if(!t) return res.status(404).json({error:'not found'});
  if(t.created_by !== req.user.id) return res.status(403).json({error:'forbidden'});
  await t.update(req.body);
  res.json(t);
});

app.delete('/api/tasks/:id', auth, async (req,res)=>{
  const t = await Task.findByPk(req.params.id);
  if(!t) return res.status(404).json({error:'not found'});
  if(t.created_by !== req.user.id) return res.status(403).json({error:'forbidden'});
  await t.destroy();
  res.json({ok:true});
});

// Task completion tracking (for ML learning)
app.post('/api/tasks/:id/complete', auth, async (req,res)=>{
  const { actual_hours, started_at } = req.body;
  const task = await Task.findByPk(req.params.id);
  if(!task || task.created_by !== req.user.id) return res.status(404).json({error:'not found'});
  
  const completedAt = new Date();
  const startedAt = started_at ? new Date(started_at) : task.createdAt;
  
  // Update task status
  await task.update({ status: 'completed' });
  
  // Record in history for ML learning
  const history = await TaskHistory.create({
    task_id: task.id,
    user_id: req.user.id,
    estimated_hours: task.estimated_effort_hours,
    actual_hours: actual_hours || task.estimated_effort_hours,
    completed_at: completedAt,
    started_at: startedAt,
    task_type: task.tags && task.tags.length > 0 ? task.tags[0] : 'general',
    tags: task.tags,
    project_name: task.project_name
  });
  
  // Record behavior
  await UserBehavior.create({
    user_id: req.user.id,
    behavior_type: 'task_completion',
    data: {
      task_id: task.id,
      estimated: task.estimated_effort_hours,
      actual: actual_hours || task.estimated_effort_hours,
      tags: task.tags,
      project: task.project_name
    }
  });
  
  // Notify ML service to learn from this completion
  axios.post(`${ML_SERVICE}/learn_from_completion`, {
    user_id: req.user.id,
    task_history: history.toJSON()
  }).catch(()=>{});
  
  res.json({ success: true, history });
});

// Get user capabilities (learned by ML)
app.get('/api/capabilities', auth, async (req,res)=>{
  const capabilities = await UserCapability.findAll({ where: { user_id: req.user.id } });
  res.json(capabilities);
});

// Get auto-scheduled daily/weekly plan
app.get('/api/schedule', auth, async (req,res)=>{
  const { period = 'daily' } = req.query; // 'daily' or 'weekly'
  const tasks = await Task.findAll({ 
    where: { created_by: req.user.id, status: 'todo' }
  });
  
  try {
    const mlResponse = await axios.post(`${ML_SERVICE}/generate_schedule`, {
      tasks: tasks.map(t => t.toJSON()),
      user_id: req.user.id,
      period: period
    });
    res.json(mlResponse.data);
  } catch(e) {
    res.status(500).json({error:'scheduling failed', details: e.message});
  }
});

// Import project history (for learning from previous projects)
app.post('/api/projects/import', auth, async (req,res)=>{
  const { project_name, tasks_data, start_date, end_date, tags } = req.body;
  
  let total_estimated = 0, total_actual = 0, completed = 0;
  const taskHistories = [];
  
  for (const taskData of tasks_data || []) {
    if (taskData.completed) {
      total_estimated += taskData.estimated_hours || 0;
      total_actual += taskData.actual_hours || 0;
      completed++;
      
      const history = await TaskHistory.create({
        user_id: req.user.id,
        estimated_hours: taskData.estimated_hours,
        actual_hours: taskData.actual_hours,
        completed_at: taskData.completed_at || new Date(),
        started_at: taskData.started_at || new Date(),
        task_type: taskData.task_type || 'general',
        tags: taskData.tags || [],
        project_name: project_name
      });
      taskHistories.push(history);
    }
  }
  
  const project = await ProjectHistory.create({
    user_id: req.user.id,
    project_name: project_name,
    total_tasks: tasks_data?.length || 0,
    completed_tasks: completed,
    total_estimated_hours: total_estimated,
    total_actual_hours: total_actual,
    start_date: start_date ? new Date(start_date) : new Date(),
    end_date: end_date ? new Date(end_date) : new Date(),
    project_tags: tags || []
  });
  
  // Notify ML service to learn from this project
  axios.post(`${ML_SERVICE}/learn_from_project`, {
    user_id: req.user.id,
    project: project.toJSON(),
    task_histories: taskHistories.map(h => h.toJSON())
  }).catch(()=>{});
  
  res.json({ success: true, project, histories_created: taskHistories.length });
});

// ML proxy for priority prediction
app.post('/api/predict_priority', auth, async (req,res)=>{
  try{
    const r = await axios.post(`${ML_SERVICE}/predict`, { task: req.body, user_id: req.user.id });
    res.json(r.data);
  }catch(e){
    res.status(500).json({error:'ml error', details: e.message});
  }
});

// Logout endpoint
app.post('/api/logout', auth, (req,res)=>{
  // JWT is stateless, so we just return success
  // In production, you might want to maintain a blacklist
  res.json({ success: true, message: 'Logged out successfully' });
});

// Overview for all users (demo: no role enforcement)
app.get('/api/overview', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'forbidden' });
  try {
    const users = await User.findAll({ attributes: ['id','name','email'] });
    const userIds = users.map(u => u.id);
    if (!userIds.length) return res.json({ metrics: [] });
    const tasks = await Task.findAll({ where: { created_by: { [Op.in]: userIds } } });
    const histories = await TaskHistory.findAll({ where: { user_id: { [Op.in]: userIds } } });
    const capabilities = await UserCapability.findAll({ where: { user_id: { [Op.in]: userIds } } });
    const userIdToTasks = new Map();
    const userIdToHistories = new Map();
    const userIdToCap = new Map();
    for(const u of users){ userIdToTasks.set(u.id, []); userIdToHistories.set(u.id, []); }
    for(const t of tasks){ const arr = userIdToTasks.get(t.created_by) || []; arr.push(t); userIdToTasks.set(t.created_by, arr); }
    for(const h of histories){ const arr = userIdToHistories.get(h.user_id) || []; arr.push(h); userIdToHistories.set(h.user_id, arr); }
    for(const c of capabilities){
      const list = userIdToCap.get(c.user_id) || [];
      list.push({ type: c.capability_type, value: c.value, confidence: c.confidence });
      userIdToCap.set(c.user_id, list);
    }
    const metrics = users.map(u => {
      const utasks = userIdToTasks.get(u.id) || [];
      const uhist = userIdToHistories.get(u.id) || [];
      const totalTasks = utasks.length;
      const completedTasks = utasks.filter(t => t.status === 'completed').length;
      const completionRate = totalTasks ? completedTasks / totalTasks : 0;
      const open = utasks.filter(t => t.status !== 'completed');
      const avgPriority = open.length ? open.reduce((s,t)=> s + (t.priority_score||0), 0) / open.length : 0;
      let speedSum = 0, speedN = 0;
      for (const h of uhist){
        if (h.actual_hours && h.estimated_hours){
          speedSum += h.estimated_hours / Math.max(0.1, h.actual_hours);
          speedN += 1;
        }
      }
      const avgSpeedRatio = speedN ? speedSum / speedN : null;
      const sevenDaysAgo = new Date(Date.now() - 7*24*3600*1000);
      const recentThroughput = uhist.filter(h => h.completed_at && new Date(h.completed_at) >= sevenDaysAgo).length;
      const capabilityList = userIdToCap.get(u.id) || [];
      const speedCapability = capabilityList.find(c => c.type === 'speed_multiplier');
      return {
        user: { id: u.id, name: u.name, email: u.email },
        totalTasks,
        completedTasks,
        completionRate,
        avgPriority,
        avgSpeedRatio,
        recentThroughput,
        learnedSpeedMultiplier: speedCapability ? speedCapability.value : null,
        capabilities: capabilityList
      };
    });
    res.json({ metrics });
  } catch(e){
    res.status(500).json({ error: 'overview_failed', details: e.message });
  }
});

// Admin override for capabilities
app.post('/api/capabilities/override', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'forbidden' });
  const { user_id, capability_type, value, confidence } = req.body || {};
  if (!user_id || !capability_type || typeof value === 'undefined') {
    return res.status(400).json({ error: 'invalid_payload' });
  }
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return res.status(400).json({ error: 'invalid_value' });
  }
  const hasConfidence = typeof confidence !== 'undefined' && confidence !== null && confidence !== '';
  const numericConfidence = hasConfidence ? Number(confidence) : undefined;
  if (hasConfidence && !Number.isFinite(numericConfidence)) {
    return res.status(400).json({ error: 'invalid_confidence' });
  }
  try {
    const [capability, created] = await UserCapability.findOrCreate({
      where: { user_id, capability_type },
      defaults: {
        value: numericValue,
        confidence: hasConfidence ? numericConfidence : 0.7,
        updated_at: new Date()
      }
    });
    if (!created) {
      capability.value = numericValue;
      if (hasConfidence) capability.confidence = numericConfidence;
      capability.updated_at = new Date();
      await capability.save();
    }
    res.json({ success: true, capability });
  } catch (e) {
    res.status(500).json({ error: 'override_failed', details: e.message });
  }
});

app.post('/api/ml/retrain', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'forbidden' });
  if (trainingJob.status === 'running') {
    return res.status(409).json({ error: 'already_running' });
  }

  resetTrainingJob();
  trainingJob.status = 'running';
  trainingJob.startedAt = new Date();
  const scriptPath = req.body?.script_path
    ? path.resolve(__dirname, req.body.script_path)
    : path.resolve(__dirname, '../ml_service/train.py');
  trainingJob.logs.push(`[${trainingJob.startedAt.toISOString()}] Starting training: ${PYTHON_BIN} ${scriptPath}`);

  const proc = spawn(PYTHON_BIN, [scriptPath], {
    cwd: path.resolve(__dirname, '../ml_service'),
    env: { ...process.env }
  });
  trainingJob.process = proc;

  const appendLog = data => {
    const text = data.toString();
    trainingJob.logs.push(text);
    if (trainingJob.logs.length > 500) {
      trainingJob.logs.splice(0, trainingJob.logs.length - 500);
    }
  };

  proc.stdout.on('data', appendLog);
  proc.stderr.on('data', appendLog);

  proc.on('close', code => {
    trainingJob.exitCode = code;
    trainingJob.finishedAt = new Date();
    trainingJob.status = code === 0 ? 'completed' : 'failed';
    trainingJob.logs.push(`[${trainingJob.finishedAt.toISOString()}] Training ${trainingJob.status} (exit code ${code})`);
  });

  res.json({
    success: true,
    status: trainingJob.status,
    startedAt: trainingJob.startedAt
  });
});

app.get('/api/ml/retrain/status', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'forbidden' });
  res.json({
    status: trainingJob.status,
    startedAt: trainingJob.startedAt,
    finishedAt: trainingJob.finishedAt,
    logs: trainingJob.logs,
    exitCode: trainingJob.exitCode
  });
});
// Start server
const PORT = process.env.PORT || 4000;
async function main(){
  await sequelize.sync({ alter: true });
  app.listen(PORT, ()=> console.log('Backend listening on',PORT));
}
main();
