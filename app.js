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

// Subjects and chapters are personal to this device, just like notes and tasks.
const defaultSubjects = ['Mathematics', 'Science', 'Social Science'].map((name, index) => ({ id: `default-${index}`, name, chapters: [] }));
let subjects = storage.get('sf-subjects', defaultSubjects);
if (!Array.isArray(subjects)) subjects = defaultSubjects;
function saveSubjects() { storage.set('sf-subjects', subjects); renderSubjects(); }
function renderSubjects(openId) {
  const list = $('#subject-list');
  if (!list) return;
  const previouslyOpen = openId || list.querySelector('details[open]')?.dataset.subject;
  list.replaceChildren();
  let chapterCount = 0, completedCount = 0;
  subjects.forEach((subject, index) => {
    if (!Array.isArray(subject.chapters)) subject.chapters = [];
    const completed = subject.chapters.filter(chapter => chapter.done).length;
    chapterCount += subject.chapters.length; completedCount += completed;
    const card = document.createElement('details'); card.className = 'subject-card'; card.dataset.subject = subject.id; card.open = subject.id === previouslyOpen;
    const summary = document.createElement('summary');
    const icon = document.createElement('span'); icon.className = 'subject-icon'; icon.textContent = ['∑', '✳', '◉'][index % 3]; icon.setAttribute('aria-hidden', 'true');
    const info = document.createElement('span'); info.className = 'subject-label';
    const name = document.createElement('strong'); name.textContent = subject.name;
    const count = document.createElement('small'); count.textContent = subject.chapters.length ? `${completed} of ${subject.chapters.length} chapters complete` : 'No chapters yet — tap to add one';
    const chevron = document.createElement('span'); chevron.className = 'subject-chevron'; chevron.textContent = '›'; chevron.setAttribute('aria-hidden', 'true');
    info.append(name, count); summary.append(icon, info, chevron);
    const body = document.createElement('div'); body.className = 'subject-body';
    const chapters = document.createElement('div'); chapters.className = 'chapter-list';
    if (!subject.chapters.length) { const empty = document.createElement('p'); empty.className = 'chapter-empty'; empty.textContent = 'Your study path starts here. Add your first chapter below.'; chapters.append(empty); }
    subject.chapters.forEach(chapter => {
      const row = document.createElement('div'); row.className = `task-item${chapter.done ? ' done' : ''}`;
      const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = chapter.done; checkbox.setAttribute('aria-label', `Mark ${chapter.name} complete`);
      checkbox.addEventListener('change', () => { chapter.done = checkbox.checked; storage.set('sf-subjects', subjects); renderSubjects(subject.id); });
      const label = document.createElement('label'); label.textContent = chapter.name;
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'delete-task'; remove.textContent = '×'; remove.setAttribute('aria-label', `Delete ${chapter.name}`);
      remove.addEventListener('click', () => { subject.chapters = subject.chapters.filter(item => item.id !== chapter.id); storage.set('sf-subjects', subjects); renderSubjects(subject.id); });
      row.append(checkbox, label, remove); chapters.append(row);
    });
    const form = document.createElement('form'); form.className = 'task-form chapter-form';
    const input = document.createElement('input'); input.placeholder = 'Add a chapter...'; input.maxLength = 120; input.required = true; input.setAttribute('aria-label', `New chapter for ${subject.name}`);
    const add = document.createElement('button'); add.type = 'submit'; add.textContent = '＋'; add.setAttribute('aria-label', 'Add chapter');
    form.append(input, add); form.addEventListener('submit', event => { event.preventDefault(); const value = input.value.trim(); if (!value) return; subject.chapters.push({ id: `${Date.now()}-${Math.random()}`, name: value, done: false }); storage.set('sf-subjects', subjects); renderSubjects(subject.id); });
    body.append(chapters, form);
    if (!subject.id.startsWith('default-')) { const removeSubject = document.createElement('button'); removeSubject.type = 'button'; removeSubject.className = 'remove-subject'; removeSubject.textContent = 'Remove subject'; removeSubject.addEventListener('click', () => { if (!window.confirm(`Remove ${subject.name} and its chapters?`)) return; subjects = subjects.filter(item => item.id !== subject.id); saveSubjects(); }); body.append(removeSubject); }
    card.append(summary, body); list.append(card);
  });
  $('#chapter-summary').textContent = `${completedCount} ${completedCount === 1 ? 'CHAPTER' : 'CHAPTERS'} COMPLETE`;
  $('#progress-text').textContent = `${completedCount} of ${chapterCount} complete`;
  const percent = chapterCount ? Math.round(completedCount / chapterCount * 100) : 0;
  $('#progress-fill').style.width = `${percent}%`;
  $('.progress-track').setAttribute('aria-valuenow', String(percent));
}
$('#subject-form')?.addEventListener('submit', event => { event.preventDefault(); const input = $('#subject-input'); const name = input.value.trim(); if (!name) return; const id = `${Date.now()}-${Math.random()}`; subjects.push({ id, name, chapters: [] }); input.value = ''; storage.set('sf-subjects', subjects); renderSubjects(id); });
renderSubjects();

// Increase this version when a future web update should be announced.
const APP_UPDATE_VERSION = '2026-12-14-subjects';
const updatePopup = $('#update-popup');
if (updatePopup && storage.get('sf-update-seen', '') !== APP_UPDATE_VERSION) {
  updatePopup.hidden = false;
  $('#update-now').focus();
  $('#update-now').addEventListener('click', () => {
    storage.set('sf-update-seen', APP_UPDATE_VERSION);
    updatePopup.hidden = true;
    window.location.reload();
  });
  $('#update-later').addEventListener('click', () => { updatePopup.hidden = true; });
}
