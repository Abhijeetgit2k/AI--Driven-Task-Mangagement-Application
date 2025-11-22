const { Sequelize, DataTypes } = require('sequelize');
const sequelize = new Sequelize({ dialect: 'sqlite', storage: './database.sqlite', logging:false });

const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey:true, autoIncrement:true },
  name: DataTypes.STRING,
  email: { type: DataTypes.STRING, unique:true },
  hashed_password: DataTypes.STRING,
  role: { type: DataTypes.STRING, defaultValue: 'user' }
});

const Task = sequelize.define('Task', {
  id: { type: DataTypes.INTEGER, primaryKey:true, autoIncrement:true },
  title: DataTypes.STRING,
  description: DataTypes.TEXT,
  due_date: DataTypes.DATE,
  estimated_effort_hours: DataTypes.FLOAT,
  status: { type: DataTypes.STRING, defaultValue: 'todo' },
  priority_score: { type: DataTypes.FLOAT, defaultValue: 0.5 },
  tags: { type: DataTypes.TEXT, get(){ const v = this.getDataValue('tags'); return v ? JSON.parse(v) : []; }, set(v){ this.setDataValue('tags', JSON.stringify(v||[])); } },
  created_by: DataTypes.INTEGER,
  scheduled_date: DataTypes.DATE,
  project_name: DataTypes.STRING
});

// Track task completion history for ML learning
const TaskHistory = sequelize.define('TaskHistory', {
  id: { type: DataTypes.INTEGER, primaryKey:true, autoIncrement:true },
  task_id: DataTypes.INTEGER,
  user_id: DataTypes.INTEGER,
  estimated_hours: DataTypes.FLOAT,
  actual_hours: DataTypes.FLOAT,
  completed_at: DataTypes.DATE,
  started_at: DataTypes.DATE,
  task_type: DataTypes.STRING,
  tags: { type: DataTypes.TEXT, get(){ const v = this.getDataValue('tags'); return v ? JSON.parse(v) : []; }, set(v){ this.setDataValue('tags', JSON.stringify(v||[])); } },
  project_name: DataTypes.STRING
});

// Track user behavior patterns
const UserBehavior = sequelize.define('UserBehavior', {
  id: { type: DataTypes.INTEGER, primaryKey:true, autoIncrement:true },
  user_id: DataTypes.INTEGER,
  behavior_type: DataTypes.STRING, // 'task_completion', 'time_spent', 'preference'
  data: { type: DataTypes.TEXT, get(){ const v = this.getDataValue('data'); return v ? JSON.parse(v) : {}; }, set(v){ this.setDataValue('data', JSON.stringify(v||{})); } },
  recorded_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

// Store learned user capabilities
const UserCapability = sequelize.define('UserCapability', {
  id: { type: DataTypes.INTEGER, primaryKey:true, autoIncrement:true },
  user_id: DataTypes.INTEGER,
  capability_type: DataTypes.STRING, // 'speed_multiplier', 'task_type_preference', 'time_of_day'
  value: DataTypes.FLOAT,
  metadata: { type: DataTypes.TEXT, get(){ const v = this.getDataValue('metadata'); return v ? JSON.parse(v) : {}; }, set(v){ this.setDataValue('metadata', JSON.stringify(v||{})); } },
  confidence: { type: DataTypes.FLOAT, defaultValue: 0.5 },
  updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

// Project history for learning from previous projects
const ProjectHistory = sequelize.define('ProjectHistory', {
  id: { type: DataTypes.INTEGER, primaryKey:true, autoIncrement:true },
  user_id: DataTypes.INTEGER,
  project_name: DataTypes.STRING,
  total_tasks: DataTypes.INTEGER,
  completed_tasks: DataTypes.INTEGER,
  total_estimated_hours: DataTypes.FLOAT,
  total_actual_hours: DataTypes.FLOAT,
  start_date: DataTypes.DATE,
  end_date: DataTypes.DATE,
  project_tags: { type: DataTypes.TEXT, get(){ const v = this.getDataValue('project_tags'); return v ? JSON.parse(v) : []; }, set(v){ this.setDataValue('project_tags', JSON.stringify(v||[])); } }
});

// Define relationships
Task.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
TaskHistory.belongsTo(User, { foreignKey: 'user_id' });
TaskHistory.belongsTo(Task, { foreignKey: 'task_id' });
UserBehavior.belongsTo(User, { foreignKey: 'user_id' });
UserCapability.belongsTo(User, { foreignKey: 'user_id' });
ProjectHistory.belongsTo(User, { foreignKey: 'user_id' });

module.exports = { 
  sequelize, 
  User, 
  Task, 
  TaskHistory, 
  UserBehavior, 
  UserCapability, 
  ProjectHistory 
};
