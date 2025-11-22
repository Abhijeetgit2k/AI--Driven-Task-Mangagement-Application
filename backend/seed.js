// Seed script: Creates 10 employees with sample tasks and completion history
const { sequelize, User, Task, TaskHistory, UserCapability, ProjectHistory } = require('./models');
const bcrypt = require('bcrypt');

// Employee profiles with different working patterns
const employees = [
  { name: 'Alice Johnson', email: 'alice@company.com', role: 'Senior Developer', speed: 0.85, pref_dev: 1.2, pref_research: 0.7 },
  { name: 'Bob Smith', email: 'bob@company.com', role: 'Data Scientist', speed: 1.15, pref_dev: 0.8, pref_research: 1.3 },
  { name: 'Carol Williams', email: 'carol@company.com', role: 'Product Manager', speed: 1.0, pref_dev: 1.0, pref_research: 1.0 },
  { name: 'David Brown', email: 'david@company.com', role: 'UI/UX Designer', speed: 0.9, pref_dev: 0.9, pref_research: 0.95 },
  { name: 'Emma Davis', email: 'emma@company.com', role: 'QA Engineer', speed: 1.1, pref_dev: 1.1, pref_research: 0.85 },
  { name: 'Frank Miller', email: 'frank@company.com', role: 'DevOps Engineer', speed: 0.95, pref_dev: 1.15, pref_research: 0.8 },
  { name: 'Grace Wilson', email: 'grace@company.com', role: 'Marketing Manager', speed: 1.05, pref_dev: 0.85, pref_research: 1.1 },
  { name: 'Henry Taylor', email: 'henry@company.com', role: 'Backend Developer', speed: 0.88, pref_dev: 1.25, pref_research: 0.75 },
  { name: 'Ivy Anderson', email: 'ivy@company.com', role: 'Technical Writer', speed: 1.0, pref_dev: 0.9, pref_research: 1.2 },
  { name: 'Jack Martinez', email: 'jack@company.com', role: 'Full Stack Developer', speed: 0.92, pref_dev: 1.1, pref_research: 0.9 }
];

// Sample task templates
const taskTemplates = [
  { title: 'Fix critical bug in payment system', type: 'dev', tags: ['dev', 'urgent'], hours: [3, 6], project: 'Payment System' },
  { title: 'Research new API integration', type: 'research', tags: ['research'], hours: [4, 8], project: 'API Integration' },
  { title: 'Write technical documentation', type: 'writing', tags: ['writing'], hours: [2, 5], project: 'Documentation' },
  { title: 'Design user interface mockups', type: 'design', tags: ['design'], hours: [3, 7], project: 'UI Redesign' },
  { title: 'Implement new feature', type: 'dev', tags: ['dev'], hours: [5, 12], project: 'Feature Development' },
  { title: 'Code review for PR #123', type: 'dev', tags: ['dev'], hours: [1, 3], project: 'Code Review' },
  { title: 'Prepare presentation slides', type: 'design', tags: ['design', 'urgent'], hours: [2, 4], project: 'Client Presentation' },
  { title: 'Update database schema', type: 'dev', tags: ['dev'], hours: [4, 10], project: 'Database Migration' },
  { title: 'Analyze user behavior data', type: 'research', tags: ['research'], hours: [3, 6], project: 'Data Analysis' },
  { title: 'Write unit tests', type: 'dev', tags: ['dev'], hours: [2, 5], project: 'Testing' },
  { title: 'Create marketing campaign', type: 'marketing', tags: ['marketing'], hours: [4, 8], project: 'Marketing Campaign' },
  { title: 'Setup CI/CD pipeline', type: 'devops', tags: ['devops'], hours: [6, 12], project: 'DevOps Setup' }
];

async function main() {
  console.log('🌱 Starting seed process...');
  await sequelize.sync({ force: true });
  
  const createdUsers = [];
  const password = 'demo123'; // Same password for all demo users
  const hashed_password = await bcrypt.hash(password, 10);

  // Create 10 employees
  console.log('👥 Creating employees...');
  for (const emp of employees) {
    const user = await User.create({
      name: emp.name,
      email: emp.email,
      hashed_password: hashed_password,
      role: 'user'
    });
    createdUsers.push({ user, profile: emp });
    console.log(`  ✓ Created: ${emp.name} (${emp.email})`);
  }
  
  // Create tasks and completion history for each employee
  console.log('\n📋 Creating tasks and completion history...');
  const now = new Date();
  
  for (let i = 0; i < createdUsers.length; i++) {
    const { user, profile } = createdUsers[i];
    const tasksCreated = [];
    
    // Create 8-12 tasks per employee (mix of completed and pending)
    const numTasks = 8 + Math.floor(Math.random() * 5);
    
    for (let j = 0; j < numTasks; j++) {
      const template = taskTemplates[Math.floor(Math.random() * taskTemplates.length)];
      const estimatedHours = template.hours[0] + Math.random() * (template.hours[1] - template.hours[0]);
      
      // Random due date: -5 to +30 days from now
      const daysOffset = -5 + Math.random() * 35;
      const dueDate = new Date(now.getTime() + daysOffset * 24 * 60 * 60 * 1000);
      
      // 60% of tasks are completed
      const isCompleted = Math.random() < 0.6;
      const status = isCompleted ? 'completed' : 'todo';
      
      const task = await Task.create({
        title: template.title,
        description: `${template.title} - ${profile.role} task`,
        due_date: dueDate,
        estimated_effort_hours: Math.round(estimatedHours * 10) / 10,
        status: status,
        tags: template.tags,
        created_by: user.id,
        project_name: template.project,
        priority_score: Math.random() * 0.5 + 0.3 // Random priority between 0.3-0.8
      });
      
      let actualHours = null;
      
      // If completed, calculate actual hours and create history record
      if (isCompleted) {
        // Calculate actual hours based on user profile
        actualHours = estimatedHours;
        
        // Apply user speed multiplier
        actualHours *= profile.speed;
        
        // Apply task type preference
        if (template.type === 'dev') {
          actualHours *= (1 / profile.pref_dev);
        } else if (template.type === 'research') {
          actualHours *= (1 / profile.pref_research);
        }
        
        // Add some random variation
        actualHours *= (0.85 + Math.random() * 0.3); // ±15% variation
        actualHours = Math.max(0.5, Math.round(actualHours * 10) / 10);
        
        // Completion date: between task creation and now
        const completionDaysAgo = Math.random() * 20; // 0-20 days ago
        const completedAt = new Date(now.getTime() - completionDaysAgo * 24 * 60 * 60 * 1000);
        const startedAt = new Date(completedAt.getTime() - actualHours * 60 * 60 * 1000);
        
        await TaskHistory.create({
          task_id: task.id,
          user_id: user.id,
          estimated_hours: task.estimated_effort_hours,
          actual_hours: actualHours,
          completed_at: completedAt,
          started_at: startedAt,
          task_type: template.type,
          tags: template.tags,
          project_name: template.project
        });
        
        // Update task with completion info
        await task.update({ status: 'completed' });
      }
      
      tasksCreated.push({ task, template, profile, actualHours });
    }
    
    // Create user capabilities based on profile
    await UserCapability.create({
      user_id: user.id,
      capability_type: 'speed_multiplier',
      value: profile.speed,
      confidence: 0.8,
      updated_at: now
    });
    
    if (profile.pref_dev !== 1.0) {
      await UserCapability.create({
        user_id: user.id,
        capability_type: 'preference_dev',
        value: profile.pref_dev,
        confidence: 0.7,
        updated_at: now
      });
    }
    
    if (profile.pref_research !== 1.0) {
      await UserCapability.create({
        user_id: user.id,
        capability_type: 'preference_research',
        value: profile.pref_research,
        confidence: 0.7,
        updated_at: now
      });
    }
    
    // Create a project history for each employee
    const completedTasks = tasksCreated.filter(t => t.task.status === 'completed');
    if (completedTasks.length > 0) {
      const totalEstimated = completedTasks.reduce((sum, t) => sum + t.task.estimated_effort_hours, 0);
      const totalActual = completedTasks.reduce((sum, t) => sum + (t.actualHours || t.task.estimated_effort_hours), 0);
      
      await ProjectHistory.create({
        user_id: user.id,
        project_name: 'Demo Project',
        total_tasks: tasksCreated.length,
        completed_tasks: completedTasks.length,
        total_estimated_hours: totalEstimated,
        total_actual_hours: totalActual > 0 ? totalActual : totalEstimated,
        start_date: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
        end_date: now,
        project_tags: ['demo', 'sample']
      });
    }
    
    console.log(`  ✓ ${profile.name}: ${tasksCreated.length} tasks (${completedTasks.length} completed)`);
  }
  
  console.log('\n✅ Seed complete!');
  console.log('\n📝 Login Credentials (all users):');
  console.log('   Password: demo123');
  console.log('\n👥 Employee Accounts:');
  employees.forEach((emp, idx) => {
    console.log(`   ${idx + 1}. ${emp.name}`);
    console.log(`      Email: ${emp.email}`);
    console.log(`      Role: ${emp.role}`);
  });
  console.log('\n💡 Each employee has:');
  console.log('   • 8-12 tasks (mix of completed and pending)');
  console.log('   • Completion history for ML learning');
  console.log('   • Learned capabilities');
  console.log('   • Project history');
  console.log('\n🚀 You can now login with any employee account!');
  
  process.exit(0);
}

main().catch(err => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
