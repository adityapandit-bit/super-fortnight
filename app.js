const storage = {
  get(key, fallback) { try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* The app remains usable without storage. */ } }
};
const $ = (selector) => document.querySelector(selector);
let tasks = storage.get('sf-tasks', []);
if (!Array.isArray(tasks)) tasks = [];
let sessions = storage.get('sf-sessions', 0);
$('#today-date').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric' }).format(new Date());
$('#notes-input').value = storage.get('sf-notes', '');
$('#notes-input').addEventListener('input', (event) => storage.set('sf-notes', event.target.value));
function renderTasks() {
  const list = $('#task-list');
  list.replaceChildren();
  tasks.forEach((task) => {
    const row = document.createElement('div'); row.className = `task-item${task.done ? ' done' : ''}`;
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = task.done; checkbox.setAttribute('aria-label', `Mark ${task.text} complete`);
    checkbox.addEventListener('change', () => { task.done = checkbox.checked; saveTasks(); });
    const label = document.createElement('label'); label.textContent = task.text;
    const remove = document.createElement('button'); remove.className = 'delete-task'; remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label', `Delete ${task.text}`);
    remove.addEventListener('click', () => { tasks = tasks.filter((item) => item.id !== task.id); saveTasks(); });
    row.append(checkbox, label, remove); list.append(row);
  });
  const completed = tasks.filter((task) => task.done).length;
  $('#remaining-count').textContent = tasks.length - completed;
  $('#completed-count').textContent = completed;
  $('#task-tag').textContent = `${tasks.length} ${tasks.length === 1 ? 'TASK' : 'TASKS'}`;
  $('#empty-tasks').hidden = tasks.length > 0;
}
function saveTasks() { storage.set('sf-tasks', tasks); renderTasks(); }
$('#task-form').addEventListener('submit', (event) => { event.preventDefault(); const input = $('#task-input'); const text = input.value.trim(); if (!text) return; tasks.push({ id: `${Date.now()}-${Math.random()}`, text, done: false }); input.value = ''; saveTasks(); });
$('#session-count').textContent = sessions;
const duration = 25 * 60;
let remaining = duration, deadline = null, interval = null;
function renderTimer() { const minutes = Math.floor(remaining / 60); const seconds = remaining % 60; $('#timer-display').textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`; }
function tick() { remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); renderTimer(); if (remaining === 0) { clearInterval(interval); interval = null; deadline = null; sessions++; storage.set('sf-sessions', sessions); $('#session-count').textContent = sessions; $('#timer-toggle').innerHTML = 'Start again <span>↗</span>'; $('#timer-status').textContent = 'SESSION COMPLETE!'; } }
$('#timer-toggle').addEventListener('click', () => { if (interval) { tick(); if (!interval) return; clearInterval(interval); interval = null; deadline = null; $('#timer-toggle').innerHTML = 'Resume focus <span>↗</span>'; $('#timer-status').textContent = 'PAUSED'; } else { if (remaining === 0) remaining = duration; deadline = Date.now() + remaining * 1000; interval = setInterval(tick, 250); $('#timer-toggle').innerHTML = 'Pause timer <span>Ⅱ</span>'; $('#timer-status').textContent = 'YOU’RE DOING GREAT'; renderTimer(); } });
$('#timer-reset').addEventListener('click', () => { clearInterval(interval); interval = null; deadline = null; remaining = duration; renderTimer(); $('#timer-toggle').innerHTML = 'Start focusing <span>↗</span>'; $('#timer-status').textContent = 'READY WHEN YOU ARE'; });
document.querySelectorAll('.nav-link').forEach((link) => link.addEventListener('click', () => { document.querySelectorAll('.nav-link').forEach((item) => item.classList.remove('active')); link.classList.add('active'); }));
renderTasks(); renderTimer();
