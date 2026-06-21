/* ============================================
   TaskFlow — app.js
   ข้อมูลเซฟใน localStorage ไม่หาย
   ============================================ */

// ───────────────────────────────
// STATE
// ───────────────────────────────
let tasks    = [];
let projects = [];
let activeProject = null;   // null = ดูทั้งหมด
let activeFilter  = 'all';  // all | active | done | overdue
let dragSrcIndex  = null;
let selectedColor = '#7C6FE0';

// ───────────────────────────────
// LOCALSTORAGE
// ───────────────────────────────
function save() {
  localStorage.setItem('tf_tasks',    JSON.stringify(tasks));
  localStorage.setItem('tf_projects', JSON.stringify(projects));
}

function load() {
  tasks    = JSON.parse(localStorage.getItem('tf_tasks')    || '[]');
  projects = JSON.parse(localStorage.getItem('tf_projects') || '[]');
  if (projects.length === 0) {
    projects = [
      { id: 'p1', name: 'งานส่วนตัว', color: '#7C6FE0' },
      { id: 'p2', name: 'งานบริษัท',  color: '#2ECC71' },
    ];
    save();
  }
}

// ───────────────────────────────
// HELPERS
// ───────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function today() {
  return new Date().toISOString().split('T')[0];
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

function dueClass(dateStr, done) {
  if (!dateStr || done) return '';
  const t = today();
  if (dateStr < t) return 'overdue';
  const soon = new Date(); soon.setDate(soon.getDate() + 2);
  const ds   = new Date(dateStr + 'T00:00:00');
  if (ds <= soon) return 'due-soon';
  return '';
}

function isOverdue(task) {
  if (!task.due || task.done) return false;
  return task.due < today();
}

function getProject(id) {
  return projects.find(p => p.id === id) || null;
}

// ───────────────────────────────
// FILTER & RENDER
// ───────────────────────────────
function getVisibleTasks() {
  let list = activeProject
    ? tasks.filter(t => t.project === activeProject)
    : [...tasks];

  if (activeFilter === 'active')  list = list.filter(t => !t.done && !isOverdue(t));
  if (activeFilter === 'done')    list = list.filter(t => t.done);
  if (activeFilter === 'overdue') list = list.filter(t => isOverdue(t));

  return list;
}

function renderTasks() {
  const board = document.getElementById('taskBoard');
  const empty = document.getElementById('emptyState');
  const list  = getVisibleTasks();

  board.innerHTML = '';

  if (list.length === 0) {
    empty.classList.add('visible');
    return;
  }
  empty.classList.remove('visible');

  list.forEach((task, idx) => {
    const realIdx = tasks.indexOf(task);
    const proj    = getProject(task.project);
    const dc      = dueClass(task.due, task.done);

    const card = document.createElement('div');
    card.className = [
      'task-card',
      task.done ? 'done' : '',
      task.priority !== 'normal' ? `priority-${task.priority}` : '',
    ].join(' ').trim();
    card.dataset.index = realIdx;
    card.draggable = true;

    card.innerHTML = `
      <span class="drag-handle">⠿</span>
      <div class="task-check ${task.done ? 'checked' : ''}" data-index="${realIdx}"></div>
      <div class="task-info">
        <div class="task-title">${escHtml(task.title)}</div>
        <div class="task-meta">
          ${proj ? `<span class="task-project-tag" style="background:${proj.color}">${escHtml(proj.name)}</span>` : ''}
          ${task.due ? `<span class="task-due ${dc}">📅 ${formatDate(task.due)}${dc === 'overdue' ? ' (เกิน!)' : ''}</span>` : ''}
          ${task.priority !== 'normal' ? `<span class="priority-badge ${task.priority}">${task.priority === 'high' ? 'สำคัญ' : 'ด่วน'}</span>` : ''}
        </div>
      </div>
      <div class="task-actions">
        <button class="task-btn" data-action="edit" data-index="${realIdx}" title="แก้ไข">✎</button>
        <button class="task-btn delete" data-action="delete" data-index="${realIdx}" title="ลบ">✕</button>
      </div>
    `;

    // Drag events
    card.addEventListener('dragstart', onDragStart);
    card.addEventListener('dragover',  onDragOver);
    card.addEventListener('dragleave', onDragLeave);
    card.addEventListener('drop',      onDrop);
    card.addEventListener('dragend',   onDragEnd);

    board.appendChild(card);
  });

  updateStats();
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSidebar() {
  const list = document.getElementById('projectList');
  list.innerHTML = `
    <li class="all-tasks-item ${activeProject === null ? 'active' : ''}" data-project="all">
      <span class="all-tasks-icon">◈</span>
      <span class="project-name">งานทั้งหมด</span>
      <span class="project-count">${tasks.length}</span>
    </li>
  `;
  projects.forEach(p => {
    const count = tasks.filter(t => t.project === p.id).length;
    const li = document.createElement('li');
    li.className = 'project-item ' + (activeProject === p.id ? 'active' : '');
    li.dataset.project = p.id;
    li.innerHTML = `
      <span class="project-dot" style="background:${p.color}"></span>
      <span class="project-name">${escHtml(p.name)}</span>
      <span class="project-count">${count}</span>
    `;
    list.appendChild(li);
  });

  // Update page title
  if (activeProject === null) {
    document.getElementById('pageTitle').textContent = 'งานทั้งหมด';
  } else {
    const p = getProject(activeProject);
    document.getElementById('pageTitle').textContent = p ? p.name : 'งาน';
  }
}

function renderProjectOptions(selectEl, selectedId) {
  selectEl.innerHTML = '<option value="">-- ไม่ระบุ --</option>';
  projects.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    if (p.id === selectedId) opt.selected = true;
    selectEl.appendChild(opt);
  });
}

function updateStats() {
  document.getElementById('statTotal').textContent   = tasks.length;
  document.getElementById('statDone').textContent    = tasks.filter(t => t.done).length;
  document.getElementById('statOverdue').textContent = tasks.filter(t => isOverdue(t)).length;
}

function render() {
  renderSidebar();
  renderTasks();
}

// ───────────────────────────────
// TASK CRUD
// ───────────────────────────────
function addTask() {
  const title = document.getElementById('taskTitle').value.trim();
  if (!title) { document.getElementById('taskTitle').focus(); return; }

  const task = {
    id:       uid(),
    title,
    project:  document.getElementById('taskProject').value || null,
    priority: document.getElementById('taskPriority').value,
    due:      document.getElementById('taskDue').value || null,
    done:     false,
    createdAt: Date.now(),
  };

  tasks.unshift(task);
  save();
  closeTaskForm();
  render();
}

function toggleDone(index) {
  tasks[index].done = !tasks[index].done;
  save();
  render();
}

function deleteTask(index) {
  tasks.splice(index, 1);
  save();
  render();
}

function openEditModal(index) {
  const task = tasks[index];
  document.getElementById('editTaskId').value = index;
  document.getElementById('editTitle').value  = task.title;
  document.getElementById('editDue').value    = task.due || '';
  renderProjectOptions(document.getElementById('editProject'), task.project);
  document.getElementById('editPriority').value = task.priority;
  document.getElementById('modalOverlay').classList.add('open');
}

function updateTask() {
  const index = parseInt(document.getElementById('editTaskId').value);
  tasks[index].title    = document.getElementById('editTitle').value.trim() || tasks[index].title;
  tasks[index].project  = document.getElementById('editProject').value || null;
  tasks[index].priority = document.getElementById('editPriority').value;
  tasks[index].due      = document.getElementById('editDue').value || null;
  save();
  closeEditModal();
  render();
}

// ───────────────────────────────
// PROJECT CRUD
// ───────────────────────────────
function addProject() {
  const name = document.getElementById('newProjectName').value.trim();
  if (!name) { document.getElementById('newProjectName').focus(); return; }
  projects.push({ id: uid(), name, color: selectedColor });
  save();
  closeProjectModal();
  render();
}

// ───────────────────────────────
// TASK FORM (inline add)
// ───────────────────────────────
function openTaskForm() {
  document.getElementById('taskTitle').value = '';
  document.getElementById('taskDue').value   = '';
  document.getElementById('taskPriority').value = 'normal';
  renderProjectOptions(document.getElementById('taskProject'), activeProject);
  if (activeProject) document.getElementById('taskProject').value = activeProject;
  document.getElementById('taskFormWrapper').classList.add('open');
  setTimeout(() => document.getElementById('taskTitle').focus(), 50);
}

function closeTaskForm() {
  document.getElementById('taskFormWrapper').classList.remove('open');
}

// ───────────────────────────────
// MODAL HELPERS
// ───────────────────────────────
function closeEditModal() {
  document.getElementById('modalOverlay').classList.remove('open');
}

function openProjectModal() {
  document.getElementById('newProjectName').value = '';
  document.getElementById('projectModalOverlay').classList.add('open');
  setTimeout(() => document.getElementById('newProjectName').focus(), 50);
}

function closeProjectModal() {
  document.getElementById('projectModalOverlay').classList.remove('open');
}

// ───────────────────────────────
// DRAG & DROP
// ───────────────────────────────
function onDragStart(e) {
  dragSrcIndex = parseInt(e.currentTarget.dataset.index);
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  e.currentTarget.classList.add('drag-over');
}

function onDragLeave(e) {
  e.currentTarget.classList.remove('drag-over');
}

function onDrop(e) {
  e.preventDefault();
  const targetIndex = parseInt(e.currentTarget.dataset.index);
  e.currentTarget.classList.remove('drag-over');
  if (dragSrcIndex === null || dragSrcIndex === targetIndex) return;

  const moved = tasks.splice(dragSrcIndex, 1)[0];
  tasks.splice(targetIndex, 0, moved);
  dragSrcIndex = null;
  save();
  render();
}

function onDragEnd(e) {
  document.querySelectorAll('.task-card').forEach(c => {
    c.classList.remove('dragging', 'drag-over');
  });
  dragSrcIndex = null;
}

// ───────────────────────────────
// EVENT DELEGATION & LISTENERS
// ───────────────────────────────
function initEvents() {
  // ── Add task ──
  document.getElementById('btnAddTask').addEventListener('click', openTaskForm);
  document.getElementById('btnCancelTask').addEventListener('click', closeTaskForm);
  document.getElementById('btnSaveTask').addEventListener('click', addTask);
  document.getElementById('taskTitle').addEventListener('keydown', e => {
    if (e.key === 'Enter') addTask();
    if (e.key === 'Escape') closeTaskForm();
  });

  // ── Edit modal ──
  document.getElementById('modalClose').addEventListener('click', closeEditModal);
  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeEditModal();
  });
  document.getElementById('btnUpdateTask').addEventListener('click', updateTask);
  document.getElementById('btnDeleteTask').addEventListener('click', () => {
    const idx = parseInt(document.getElementById('editTaskId').value);
    deleteTask(idx);
    closeEditModal();
  });

  // ── Project modal ──
  document.getElementById('btnAddProject').addEventListener('click', openProjectModal);
  document.getElementById('projectModalClose').addEventListener('click', closeProjectModal);
  document.getElementById('projectModalCancel').addEventListener('click', closeProjectModal);
  document.getElementById('projectModalOverlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeProjectModal();
  });
  document.getElementById('btnSaveProject').addEventListener('click', addProject);
  document.getElementById('newProjectName').addEventListener('keydown', e => {
    if (e.key === 'Enter') addProject();
  });

  // ── Color picker ──
  document.getElementById('colorPicker').addEventListener('click', e => {
    const sw = e.target.closest('.color-swatch');
    if (!sw) return;
    document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
    sw.classList.add('active');
    selectedColor = sw.dataset.color;
  });

  // ── Task board delegation ──
  document.getElementById('taskBoard').addEventListener('click', e => {
    const check = e.target.closest('.task-check');
    if (check) { toggleDone(parseInt(check.dataset.index)); return; }

    const btn = e.target.closest('.task-btn');
    if (!btn) return;
    const idx = parseInt(btn.dataset.index);
    if (btn.dataset.action === 'edit')   openEditModal(idx);
    if (btn.dataset.action === 'delete') { if (confirm('ลบงานนี้?')) deleteTask(idx); }
  });

  // ── Filter buttons ──
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      render();
    });
  });

  // ── Sidebar project click (delegation) ──
  document.getElementById('projectList').addEventListener('click', e => {
    const item = e.target.closest('[data-project]');
    if (!item) return;
    activeProject = item.dataset.project === 'all' ? null : item.dataset.project;
    closeTaskForm();
    render();
  });
}

// ───────────────────────────────
// INIT
// ───────────────────────────────
function init() {
  load();
  initEvents();
  render();
}

document.addEventListener('DOMContentLoaded', init);
