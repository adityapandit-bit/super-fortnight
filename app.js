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
  const filter = $('#task-filter')?.value || 'all'; const sort = $('#task-sort')?.value || 'newest'; const tagFilter = ($('#task-tag-filter')?.value || '').trim().toLocaleLowerCase();
  const visible = tasks.map((task, index) => ({task,index})).filter(({task}) => (filter === 'all' || (filter === 'open' && !task.done) || (filter === 'done' && task.done) || (filter === 'pinned' && task.pinned)) && (!tagFilter || (task.tags || []).some(tag => tag.toLocaleLowerCase().includes(tagFilter))));
  const priorityOrder = {high: 0, normal: 1, low: 2};
  visible.sort((a,b) => Number(!!b.task.pinned) - Number(!!a.task.pinned) || (sort === 'oldest' ? a.index - b.index : sort === 'name' ? a.task.text.localeCompare(b.task.text) : sort === 'priority' ? (priorityOrder[a.task.priority || 'normal'] - priorityOrder[b.task.priority || 'normal']) || b.index - a.index : b.index - a.index));
  visible.forEach(({task}) => {
    const row = document.createElement('div'); row.className = `task-item${task.done ? ' done' : ''}`;
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = task.done; checkbox.setAttribute('aria-label', `Mark ${task.text} complete`);
    checkbox.addEventListener('change', () => { task.done = checkbox.checked; saveTasks(); });
    const info = document.createElement('div'); info.className = 'task-item-info'; const label = document.createElement('label'); label.textContent = task.text; info.append(label);
    const metadata = document.createElement('small'); metadata.className = 'task-metadata'; metadata.textContent = [task.priority === 'high' ? 'HIGH PRIORITY' : task.priority === 'low' ? 'LOW PRIORITY' : '', ...(task.tags || []).map(tag => `#${tag}`)].filter(Boolean).join(' · '); info.append(metadata);
    const pin = document.createElement('button'); pin.className = 'pin-task'; pin.type = 'button'; pin.textContent = task.pinned ? '★' : '☆'; pin.setAttribute('aria-label', `${task.pinned ? 'Unpin' : 'Pin'} ${task.text}`); pin.setAttribute('aria-pressed', String(!!task.pinned)); pin.addEventListener('click', () => { task.pinned = !task.pinned; saveTasks(); });
    const remove = document.createElement('button'); remove.className = 'delete-task'; remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label', `Delete ${task.text}`);
    remove.addEventListener('click', () => { tasks = tasks.filter((item) => item.id !== task.id); saveTasks(); });
    row.append(checkbox, info, pin, remove); list.append(row);
  });
  if (!visible.length && tasks.length) { const empty = document.createElement('p'); empty.className = 'journey-note'; empty.textContent = 'No tasks match these filters.'; list.append(empty); }
  const completed = tasks.filter((task) => task.done).length;
  $('#remaining-count').textContent = tasks.length - completed;
  $('#completed-count').textContent = completed;
  $('#task-tag').textContent = `${tasks.length} ${tasks.length === 1 ? 'TASK' : 'TASKS'}`;
  $('#empty-tasks').hidden = tasks.length > 0;
}
function saveTasks() { storage.set('sf-tasks', tasks); renderTasks(); }
$('#task-form').addEventListener('submit', (event) => { event.preventDefault(); const input = $('#task-input'); const text = input.value.trim(); if (!text) return; const tags = $('#task-tags').value.split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 10); tasks.push({ id: `${Date.now()}-${Math.random()}`, text, done: false, tags, priority: $('#task-priority').value, pinned: false }); input.value = ''; $('#task-tags').value = ''; saveTasks(); });
['task-filter','task-sort','task-tag-filter'].forEach(id => document.getElementById(id)?.addEventListener('input', renderTasks));
$('#session-count').textContent = sessions;
const duration = 25 * 60;
let remaining = duration, deadline = null, interval = null;
function renderTimer() { const minutes = Math.floor(remaining / 60); const seconds = remaining % 60; $('#timer-display').textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`; }
function tick() { remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); renderTimer(); if (remaining === 0) { clearInterval(interval); interval = null; deadline = null; sessions++; storage.set('sf-sessions', sessions); $('#session-count').textContent = sessions; $('#timer-toggle').innerHTML = 'Start again <span>↗</span>'; $('#timer-status').textContent = 'SESSION COMPLETE!'; } }
$('#timer-toggle').addEventListener('click', () => { if (interval) { tick(); if (!interval) return; clearInterval(interval); interval = null; deadline = null; $('#timer-toggle').innerHTML = 'Resume focus <span>↗</span>'; $('#timer-status').textContent = 'PAUSED'; } else { if (remaining === 0) remaining = duration; deadline = Date.now() + remaining * 1000; interval = setInterval(tick, 250); $('#timer-toggle').innerHTML = 'Pause timer <span>Ⅱ</span>'; $('#timer-status').textContent = 'YOU’RE DOING GREAT'; renderTimer(); } });
$('#timer-reset').addEventListener('click', () => { clearInterval(interval); interval = null; deadline = null; remaining = duration; renderTimer(); $('#timer-toggle').innerHTML = 'Start focusing <span>↗</span>'; $('#timer-status').textContent = 'READY WHEN YOU ARE'; });
// Each workspace area has its own screen; hash links also support Android Back.
const pageNames = { home: 'Home', exams: 'Exams', habits: 'Study habits', challenges: 'Challenges', wellness: 'Wellness', sounds: 'Focus sounds', 'study-ai': 'Study AI', flashcards: 'Flashcards', practice: 'Practice', search: 'Search', clips: 'Study clips', mindmap: 'Mind map', vocabulary: 'Vocabulary', profile: 'Settings', subjects: 'Subjects', 'subject-workspace': 'Subject workspace', tasks: 'My tasks', focus: 'Focus timer', progress: 'Progress', notes: 'Quick notes' };
const journeyPages = ['exams', 'habits', 'wellness', 'sounds'];
const toolkitPages = ['study-ai', 'flashcards', 'practice', 'search', 'clips'];
function showPage() {
  const requested = location.hash.slice(1) || 'home';
  const page = Object.prototype.hasOwnProperty.call(pageNames, requested) ? requested : 'home';
  document.body.dataset.page = page;
  document.querySelector('.welcome').hidden = true;
  document.querySelector('.overview').hidden = page !== 'progress';
  document.querySelector('#home-summary').hidden = page !== 'home';
  document.getElementById('planning').hidden = !journeyPages.includes(page);
  document.getElementById('study-toolkit').hidden = !toolkitPages.includes(page);
  [...journeyPages, ...toolkitPages, 'challenges', 'mindmap', 'vocabulary', 'profile', 'subjects', 'subject-workspace', 'progress', 'tasks', 'focus', 'notes'].forEach(id => { document.getElementById(id).hidden = page !== id; });
  const workspace = document.querySelector('.workspace-grid');
  workspace.hidden = !['tasks', 'focus', 'notes'].includes(page);
  document.querySelector('.right-column').hidden = !['focus', 'notes'].includes(page);
  document.querySelector('#page-title').textContent = pageNames[page];
  const settingsLink = document.querySelector('.settings-link'); if (settingsLink) { if (page === 'profile') settingsLink.setAttribute('aria-current', 'page'); else settingsLink.removeAttribute('aria-current'); }
  const recentAllowed = ['subjects','notes','practice','flashcards','study-ai','focus','exams','tasks','clips','mindmap','vocabulary'];
  try {
    if (recentAllowed.includes(page)) sessionStorage.setItem('sf-recent-page', page);
    const recent = sessionStorage.getItem('sf-recent-page');
    if (recentAllowed.includes(recent)) { $('#home-continue').href = `#${recent}`; $('#home-continue-text').textContent = pageNames[recent]; }
  } catch {}
  const section = ({'subject-workspace':'subjects',tasks:'home',notes:'subjects',exams:'subjects',search:'subjects',flashcards:'practice','study-ai':'practice',clips:'practice',mindmap:'practice',vocabulary:'practice',sounds:'focus',wellness:'focus',habits:'progress',challenges:'progress'})[page] || page;
  document.querySelectorAll('.bottom-nav a').forEach(link => { const active = link.getAttribute('href') === `#${section}`; link.classList.toggle('active', active); if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); });
  document.querySelectorAll('.nav-link').forEach(link => { const active = link.getAttribute('href') === `#${section}`; link.classList.toggle('active', active); if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); });
  window.scrollTo(0, 0);
  // Native hash navigation may scroll after the route handler; reset after layout.
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => window.scrollTo(0, 0));
}
window.addEventListener('load', () => { if (location.hash) window.scrollTo(0, 0); }, {once:true});
const pageTrail = []; let previousPageHash = location.hash || '#home'; let navigatingBack = false;
$('#page-back').addEventListener('click', () => { const target = pageTrail.pop() || '#home'; navigatingBack = true; if ((location.hash || '#home') === target) { navigatingBack = false; return; } location.hash = target; });
window.addEventListener('hashchange', () => { if (!navigatingBack) pageTrail.push(previousPageHash); navigatingBack = false; previousPageHash = location.hash || '#home'; showPage(); });
showPage();
renderTasks(); renderTimer();

// Subjects and chapters are personal to this device, just like notes and tasks.
const defaultSubjects = ['Mathematics', 'Science', 'Social Science'].map((name, index) => ({ id: `default-${index}`, name, chapters: [] }));
let subjectItems = storage.get('sf-subject-items', []);
if (!Array.isArray(subjectItems)) subjectItems = [];
let subjects = storage.get('sf-subjects', defaultSubjects);
if (!Array.isArray(subjects)) subjects = defaultSubjects;
// Class 10 pre-board syllabus transcribed from the supplied five-page PDF.
// It is opt-in so existing personal subjects and progress are never replaced.
const preboardSyllabus = [
  {name:'English',aliases:['english'],chapters:[
    'Reading: Reading Comprehension',
    'Grammar: Determiners','Grammar: Modals','Grammar: Subject Verb Agreement','Grammar: Clauses','Grammar: Tenses','Grammar: Reported Speech',
    'Grammar formats: Gap Filling, Editing/Omission, Sentence Transformation or Sentence Reordering',
    'Writing: Application Writing','Writing: Formal Letters — Editor, Inquiry, Placing an Order and Complaint','Writing: Factual Description (Place/Person/Object)','Writing: Article Writing',
    'Literature: Two Gentlemen of Verona','Literature: Mrs. Packletide’s Tiger','Literature: The Letter','Literature: A Shady Plot','Literature: Patol Babu, Film Star','Literature: Virtually True',
    'Drama: The Dear Departed','Drama: Julius Caeser','Poem: The Frog and the Nightingale','Poem: Not Marbles Nor the Gilded Monuments','Poem: Ozymandias','Poem: The Rime of Ancient Mariner Part I and Part II','Poem: Snake','MCB Units 1 to 6'
  ]},
  {name:'Hindi',aliases:['hindi','हिंदी','हिन्दी'],chapters:[
    'अपठित: अपठित गद्यांश','स्पर्श (गद्य): बड़े भाई साहब','स्पर्श (गद्य): डायरी की एक पन्ना','स्पर्श (गद्य): तताँरा वामीरो कथा','स्पर्श (गद्य): तीसरी कसम के शिल्पकार शैलेन्द्र','स्पर्श (गद्य): अब कहाँ दूसरे के दुख से दुखी होने वाले','स्पर्श (गद्य): पतझर में टूटी पत्तियाँ','स्पर्श (गद्य): कारतूस',
    'स्पर्श (पद्य): साखी-कबीर','स्पर्श (पद्य): पद-मीरा','स्पर्श (पद्य): मनुष्यता','स्पर्श (पद्य): पर्वत प्रदेश में पावस','स्पर्श (पद्य): तोप','स्पर्श (पद्य): कर चले हम फ़िदा','स्पर्श (पद्य): आत्मत्राण',
    'संचयन भाग 2: हरिहर काका','संचयन भाग 2: सपनों के-से दिन','संचयन भाग 2: टोपी शुक्ला',
    'व्याकरण: पदबंध','व्याकरण: रचना के आधार पर वाक्य रूपांतरण','व्याकरण: समास','व्याकरण: मुहावरे',
    'लेखन: अनुच्छेद लेखन','लेखन: औपचारिक पत्र लेखन','लेखन: सूचना लेखन','लेखन: विज्ञापन लेखन','लेखन: लघुकथा लेखन/ई-मेल लेखन'
  ]},
  {name:'Mathematics',aliases:['mathematics','maths','math'],chapters:['Complete syllabus as per CBSE (individual chapters not listed in the PDF)']},
  {name:'Sanskrit',aliases:['sanskrit','संस्कृत'],chapters:[
    'अपठितावबोधनम्','व्याकरण: सन्धिः — स्वर, व्यञ्जन और विसर्ग','व्याकरण: समासः — अव्ययीभाव, द्वन्द्व, तत्पुरुष, बहुव्रीहि, कर्मधारय',
    'व्याकरण: प्रत्ययाः — तल्, त्व, ठक्, टाप्, मतुप्, ङीप्, तव्यत्, अनीयर्, क्त, क्तवतु','व्याकरण: वाच्यपरिवर्तनम् (केवलं लट्लकारे)','व्याकरण: समयलेखनम्','व्याकरण: अव्ययाः','व्याकरण: अशुद्धि-संशोधनम्',
    'पाठ 1: शुचिपर्यावरणम्','पाठ 2: बुद्धिर्बलवती सदा','पाठ 4: शिशुलालनम्','पाठ 5: जननी तुल्यवत्सला','पाठ 6: सुभाषितानि','पाठ 7: सौहार्दं प्रकृतेः शोभा','पाठ 8: विचित्रः साक्षी','पाठ 9: सूक्तयः','पाठ 12: अन्योक्तयः',
    'रचनात्मक कार्य: औपचारिकम् अथवा अनौपचारिकम् पत्रम्','रचनात्मक कार्य: चित्रवर्णनम् अथवा अनुच्छेदलेखनम्','रचनात्मक कार्य: संस्कृत-भाषायाम् अनुवादः'
  ]},
  {name:'Science',aliases:['science'],chapters:[
    'Chemistry: Chemical Reaction and Equations','Chemistry: Acid, Bases and Salt','Chemistry: Metal and Non Metals','Chemistry: Carbon and its Compounds',
    'Biology: Life Processes','Biology: Control and Coordination','Biology: How do Organisms Reproduce?','Biology: Heredity','Biology: Our Environment',
    'Physics: Light','Physics: Human Eye and Colourful World','Physics: Electricity','Physics: Magnetic Effects of Electric Current'
  ]},
  {name:'Social Science',aliases:['social science','social studies','sst'],chapters:[
    'History: The Rise of Nationalism in Europe','History: Nationalism in India','History: The Making of a Global World (subtopics 1 to 1.3 only)','History: Print Culture and the Modern World',
    'Geography: Resources','Geography: Forest and Wildlife','Geography: Water Resources','Geography: Agriculture','Geography: Minerals and Energy Resources','Geography: Manufacturing Industries','Geography: Lifelines of Economy (map only)',
    'Political Science: Power Sharing','Political Science: Federalism','Political Science: Gender, Religion and Caste','Political Science: Political Parties','Political Science: Outcomes of Democracy',
    'Economics: Development','Economics: Sectors of Indian Economy','Economics: Money and Credit','Economics: Globalisation and the Indian Economy (what is globalisation; factors enabled globalisation)'
  ]},
  {name:'Artificial Intelligence',aliases:['artificial intelligence','ai'],chapters:[
    'Complete syllabus as per CBSE (as stated in the PDF)',
    'Part A Unit 1: Communication Skills-II','Part A Unit 2: Self-Management Skills-II','Part A Unit 3: ICT Skills-II','Part A Unit 4: Entrepreneurial Skills-II','Part A Unit 5: Green Skills-II',
    'Part B Unit 1: Revisiting AI Project Cycle & Ethical Frameworks for AI','Part B Unit 2: Advanced Concepts of Modeling in AI','Part B Unit 3: Evaluating Models','Part B Unit 5: Computer Vision','Part B Unit 6: Natural Language Processing'
  ]},
  {name:'PAT',aliases:['pat'],chapters:[
    'Part A Unit 1: Communication Skills-II','Part A Unit 2: Self-Management Skills-II','Part A Unit 3: ICT Skills-II','Part A Unit 4: Entrepreneurial Skills-II','Part A Unit 5: Green Skills-II',
    'Part B Unit 1: Roles & Responsibilities of Early Years Physical Activity Facilitator','Part B Unit 2: Assessment and Evaluation of Students','Part B Unit 3: Free-Play','Part B Unit 4: Monitoring and Inventory Management'
  ]}
];
function normalizeSyllabusChapter(value) {
  return String(value || '').normalize('NFC').toLocaleLowerCase().replace(/^(?:chemistry|biology|physics|history|geography|political science|economics|literature|drama|poem|reading|writing|grammar)\s*:\s*/,'').replace(/^(?:chapter|unit)\s*\d+\s*[-.:]?\s*/,'').replace(/\s+/g,' ').trim();
}
$('#import-preboard')?.addEventListener('click', () => {
  const status = $('#import-preboard-status');
  status.textContent = 'Adding syllabus…';
  try {
    const next = subjects.map(subject => ({...subject, chapters:Array.isArray(subject.chapters) ? subject.chapters.map(chapter => ({...chapter})) : []}));
    let addedSubjects = 0, addedChapters = 0;
    preboardSyllabus.forEach((entry, subjectIndex) => {
      let subject = next.find(item => typeof item.name === 'string' && entry.aliases.includes(item.name.normalize('NFC').trim().toLocaleLowerCase()));
      if (!subject) { subject = {id:`preboard-${Date.now()}-${subjectIndex}-${Math.random()}`,name:entry.name,chapters:[]}; next.push(subject); addedSubjects++; }
      const seen = new Set(subject.chapters.map(chapter => normalizeSyllabusChapter(chapter.name)));
      entry.chapters.forEach((name,chapterIndex) => {
        const normalized = normalizeSyllabusChapter(name); if (seen.has(normalized)) return;
        subject.chapters.push({id:`preboard-${Date.now()}-${subjectIndex}-${chapterIndex}-${Math.random()}`,name,done:false}); seen.add(normalized); addedChapters++;
      });
    });
    localStorage.setItem('sf-subjects',JSON.stringify(next)); subjects = next;
    status.textContent = addedChapters ? `Added ${addedChapters} syllabus entries (${addedSubjects} new subjects). Open a subject below to see its chapters. Existing work was kept.` : 'The syllabus is already added. Open a subject below to see its chapters.';
    renderSubjects();
  } catch { status.textContent = 'Could not add the syllabus. Please check device storage and try again; existing work was not intentionally removed.'; }
});

// Short, original revision notes based on the user's supplied Class X maths chapters.
const mathsRevision = [
  {n:2,title:'Polynomials',page:'14',text:`A polynomial in x is an expression with non-negative whole-number powers of x. Its zeroes are the x-values where its graph crosses or touches the x-axis.
For ax² + bx + c, a ≠ 0, with zeroes α and β: α + β = −b/a and αβ = c/a.
Example: x² − 5x + 6 = (x − 2)(x − 3), so the zeroes are 2 and 3; their sum is 5 and product is 6.`},
  {n:3,title:'Pair of Linear Equations in Two Variables',page:'14',text:`Two linear equations represent two straight lines. Intersecting lines have one solution; coincident lines have infinitely many; distinct parallel lines have none.
Solve algebraically by substitution or elimination.
Example: x + y = 5 and x − y = 1. Adding gives 2x = 6, so x = 3 and y = 2. Check both equations.`},
  {n:4,title:'Quadratic Equations',page:'10–11',text:`A quadratic equation has form ax² + bx + c = 0, where a ≠ 0. Its roots make the expression zero. Factorisation or the quadratic formula can be used.
For discriminant D = b² − 4ac: D > 0 gives two distinct real roots, D = 0 equal real roots, and D < 0 no real roots. When D ≥ 0, x = (−b ± √D)/(2a).
Example: x² − 5x + 6 = 0 has roots 2 and 3.`},
  {n:5,title:'Arithmetic Progressions',page:'24',text:`An arithmetic progression (AP) has a constant difference d between consecutive terms. First term = a; nth term aₙ = a + (n − 1)d.
Sum of first n terms: Sₙ = n/2 [2a + (n − 1)d], or n/2 (a + l) if the last term l is known.
Example: 2, 5, 8, … has a = 2, d = 3; its fifth term is 14 and the first five terms sum to 40.`},
  {n:6,title:'Triangles',page:'25–26',text:`Similar triangles have equal corresponding angles and proportional corresponding sides. The similarity criteria include AA, SSS and SAS.
A line parallel to one side of a triangle divides the other two sides in the same ratio (Basic Proportionality Theorem); its converse also holds.
Example: if DE ∥ BC in triangle ABC, with D on AB and E on AC, then AD/DB = AE/EC, when the denominators are non-zero.`},
  {n:7,title:'Coordinate Geometry',page:'14',text:`For A(x₁,y₁) and B(x₂,y₂), distance AB = √[(x₂ − x₁)² + (y₂ − y₁)²]. Midpoint = ((x₁ + x₂)/2, (y₁ + y₂)/2).
A point dividing AB internally in ratio m:n has coordinates ((mx₂ + nx₁)/(m+n), (my₂ + ny₁)/(m+n)).
Example: distance between (0,0) and (3,4) is 5.`},
  {n:8,title:'Introduction to Trigonometry',page:'20',text:`In a right triangle relative to an acute angle θ: sin θ = opposite/hypotenuse, cos θ = adjacent/hypotenuse, and tan θ = opposite/adjacent.
Where defined: tan θ = sin θ/cos θ; cosec θ = 1/sin θ; sec θ = 1/cos θ; cot θ = 1/tan θ.
Identities: sin²θ + cos²θ = 1; 1 + tan²θ = sec²θ; 1 + cot²θ = cosec²θ, wherever defined. For 30°, sin = 1/2, cos = √3/2, tan = 1/√3.`},
  {n:9,title:'Some Applications of Trigonometry',page:'11',text:`The line of sight joins the observer’s eye to the object. An angle of elevation is measured above the horizontal; an angle of depression is measured below it.
Draw a labelled right triangle and choose a suitable trigonometric ratio. If the vertical height is h and horizontal distance is d, tan θ = h/d (assuming the observer’s eye is at ground level).
Example: if d = 10 m and θ = 45°, h = 10 m.`},
  {n:10,title:'Circles',page:'10',text:`A tangent touches a circle at one point. The radius through the point of contact is perpendicular to the tangent.
The two tangent segments drawn to a circle from the same external point have equal lengths.
Example: if PA and PB are tangents from P and PA = 7 cm, then PB = 7 cm.`},
  {n:11,title:'Areas Related to Circles',page:'7',text:`For a circle of radius r and a central angle θ in degrees: arc length = (θ/360) × 2πr; sector area = (θ/360) × πr².
The area of a minor segment is the area of its sector minus the area of the triangle formed by the radii and chord.
Example: a 90° sector of a circle of radius 14 cm has area 49π cm².`},
  {n:12,title:'Surface Areas and Volumes',page:'10',text:`For a combination of solids, calculate the exposed surface areas only: shared faces inside the object are not exposed. Add volumes for joined solids and subtract removed portions.
Cylinder: curved area 2πrh and volume πr²h. Cone: curved area πrl and volume (1/3)πr²h, where l = √(r²+h²). Sphere: area 4πr² and volume (4/3)πr³.
Keep units consistent and distinguish square units from cubic units.`},
  {n:13,title:'Statistics',page:'30–31',text:`For grouped data, class mark xᵢ = (lower limit + upper limit)/2, and mean = Σfᵢxᵢ/Σfᵢ. Cumulative frequency is the running total of frequencies.
Median = l + [(N/2 − cf)/f]h, where l is the median-class lower boundary, cf the previous cumulative frequency, f its frequency and h class width.
Mode = l + [(f₁ − f₀)/(2f₁ − f₀ − f₂)]h, using the modal class frequency f₁ and its preceding and succeeding frequencies f₀ and f₂. Use continuous class intervals.`},
  {n:14,title:'Probability',page:'16',text:`For equally likely outcomes, P(E) = number of outcomes favourable to E / total number of possible outcomes.
0 ≤ P(E) ≤ 1. A sure event has probability 1 and an impossible event has probability 0. For the complement, P(not E) = 1 − P(E).
Example: for a fair six-sided die, P(even number) = 3/6 = 1/2.`}
];
$('#import-maths-material')?.addEventListener('click', () => {
  const status=$('#import-maths-status'); status.textContent='Adding Maths chapters and revision notes…';
  let oldSubjects, oldItems; const previousSubjects=subjects, previousItems=subjectItems; let wroteSubjects=false;
  try {
    oldSubjects=localStorage.getItem('sf-subjects'); oldItems=localStorage.getItem('sf-subject-items');
    const nextSubjects=subjects.map(subject=>({...subject,chapters:Array.isArray(subject.chapters)?subject.chapters.map(chapter=>({...chapter})):[]}));
    let math=nextSubjects.find(subject=>typeof subject.name==='string' && ['mathematics','maths','math'].includes(subject.name.trim().toLocaleLowerCase()));
    if (!math) { math={id:`math-${Date.now()}-${Math.random()}`,name:'Mathematics',chapters:[]}; nextSubjects.push(math); }
    const known=new Set(math.chapters.map(chapter=>normalizeSyllabusChapter(chapter.name)));
    let addedChapters=0, addedNotes=0; const nextItems=[...subjectItems], now=new Date().toISOString();
    for (const entry of mathsRevision) {
      const key=normalizeSyllabusChapter(entry.title);
      if (!known.has(key)) { math.chapters.push({id:`math-ch-${entry.n}-${Date.now()}-${Math.random()}`,name:entry.title,done:false}); known.add(key); addedChapters++; }
      const sourceKey=`ncert-maths-2026-27-ch-${entry.n}`;
      if (!nextItems.some(item=>item.subjectId===math.id && item.sourceKey===sourceKey)) {
        const note={id:`math-note-${entry.n}-${Date.now()}-${Math.random()}`,subjectId:math.id,type:'note',title:`Ch ${entry.n}: ${entry.title}`,content:`${entry.text}\n\nSource: jemh1${String(entry.n).padStart(2,'0')}.pdf, PDF page ${entry.page}. Review the textbook for details.`,tag:'maths',favorite:false,createdAt:now,updatedAt:now,sourceKey}; note.content=detailedRevisionContent(note) || note.content; nextItems.push(note); addedNotes++;
      }
    }
    localStorage.setItem('sf-subjects',JSON.stringify(nextSubjects)); wroteSubjects=true;
    localStorage.setItem('sf-subject-items',JSON.stringify(nextItems)); subjects=nextSubjects; subjectItems=nextItems; renderSubjects();
    status.textContent=addedNotes || addedChapters ? `Added ${addedChapters} chapters and ${addedNotes} revision notes. Open Mathematics → subject workspace → Notes. Chapter 1 was not supplied.` : 'Maths chapters and revision notes are already added. Open Mathematics → subject workspace → Notes.';
  } catch {
    subjects=previousSubjects; subjectItems=previousItems;
    if (wroteSubjects) { try { if (oldSubjects===null) localStorage.removeItem('sf-subjects'); else localStorage.setItem('sf-subjects',oldSubjects); if (oldItems===null) localStorage.removeItem('sf-subject-items'); else localStorage.setItem('sf-subject-items',oldItems); } catch {} }
    status.textContent='Could not add Maths material. Check device storage and your existing data before retrying.';
  }
});

// Revision notes from the supplied Democratic Politics-II and Economics chapters.
const socialRevision = [
  {section:'Political Science',n:1,title:'Power Sharing',file:'jess401.pdf',pages:'2–9',text:`Power sharing distributes authority rather than concentrating it in one place. Belgium used accommodation between language communities; Sri Lanka’s majoritarian policies created tension among communities.
Prudential reasons: sharing can reduce conflict and support stability. Moral reason: sharing power is part of democracy because people have a right to participate.
Forms include sharing among organs of government, levels of government, social groups, and political parties or pressure groups.
Review: How do prudential and moral reasons for power sharing differ?`},
  {section:'Political Science',n:2,title:'Federalism',file:'jess402.pdf',pages:'2–6, 12–14',text:`Federalism divides powers between different levels of government. Each level has powers over specified subjects, and the Constitution protects this division.
India’s Union, State and Concurrent Lists distribute subjects; residuary powers rest with the Union. Courts interpret constitutional disputes.
Decentralisation transfers power to local governments. Constitutional changes in 1992 strengthened rural and urban local bodies, including regular elections and reservations.
Review: Distinguish the Union List from the Concurrent List; why is decentralisation useful?`},
  {section:'Political Science',n:3,title:'Gender, Religion and Caste',file:'jess403.pdf',pages:'2–3, 7–13',text:`Gender divisions involve unequal social roles and opportunities, not simply biological differences. Demands for equal rights and representation can make democracy more inclusive.
Communalism treats religion as the sole basis of political community and may promote exclusion or conflict. India’s constitutional framework protects freedom of religion and treats religions without establishing an official state religion.
Caste inequalities persist, but caste does not alone determine electoral outcomes: voters have multiple concerns and identities.
Review: Explain one way in which gender inequality or caste inequality appears in public life.`},
  {section:'Political Science',n:4,title:'Political Parties',file:'jess404.pdf',pages:'2–5, 12–16',text:`A political party is a group that comes together to contest elections and exercise political power around shared policies. Parties nominate candidates, offer policies, form or oppose governments and shape public opinion.
Parties connect citizens and government, but may face challenges including weak internal democracy, dynastic succession, money and muscle power, and limited meaningful choices.
Reforms and active citizen participation can improve accountability; reforms should be assessed by how they work in practice.
Review: Name two functions of parties and explain one challenge they face.`},
  {section:'Political Science',n:5,title:'Outcomes of Democracy',file:'jess405.pdf',pages:'2–10',text:`Democracy is assessed through accountable, responsive and legitimate government, as well as its effects on economic well-being, inequality, social diversity, dignity and freedom.
Democratic decisions involve discussion and can take time; procedures and public scrutiny help make governments answerable. Elections alone do not guarantee that all expectations are met.
Democracy can accommodate differences, but economic inequalities may persist. Respect for equal dignity and freedom is central to democratic life.
Review: Why can political equality coexist with economic inequality?`},
  {section:'Economics',n:1,title:'Development',file:'jess201.pdf',pages:'3–15',text:`Different people can have different development goals; one person’s goal can conflict with another’s. Income matters, but security, equality, freedom and respect also matter.
Per capita income = total income ÷ population. It helps compare averages but does not show how income is distributed. Health, education and public facilities are also important indicators.
Sustainable development meets present needs while considering future generations and the limits of natural resources.
Review: Why is per capita income alone insufficient to compare development?`},
  {section:'Economics',n:2,title:'Sectors of Indian Economy',file:'jess202.pdf',pages:'3–10, 13–18',text:`Primary activities use natural resources; secondary activities transform materials into goods; tertiary activities provide services supporting production and daily life.
Organised and unorganised sectors differ in registration, rules and working protections; public and private sectors differ by ownership. These are different ways to classify activities.
Disguised unemployment occurs when more people work than are needed, so some workers could leave without reducing output. Productive opportunities and public investment can help address underemployment.
Review: Give one example each of primary, secondary and tertiary work.`},
  {section:'Economics',n:3,title:'Money and Credit',file:'jess203.pdf',pages:'2–8, 11–14',text:`Money acts as a medium of exchange and avoids the need for a double coincidence of wants in barter. Currency and demand deposits are modern forms discussed in the chapter.
Banks accept deposits and extend loans. Terms of credit can include interest, collateral, documentation and repayment conditions; credit can support activity but may also create debt problems.
Formal lenders include banks and cooperatives; informal lenders include moneylenders and traders. The Reserve Bank of India supervises formal banks. Self-help groups can help members save and access credit.
Review: What is collateral, and why do the terms of credit matter?`}
];
$('#import-social-material')?.addEventListener('click', () => {
  const status=$('#import-social-status'); status.textContent='Adding Social Science chapters and notes…';
  let oldSubjects, oldItems; const previousSubjects=subjects, previousItems=subjectItems; let wroteSubjects=false;
  try {
    oldSubjects=localStorage.getItem('sf-subjects'); oldItems=localStorage.getItem('sf-subject-items');
    const nextSubjects=subjects.map(subject=>({...subject,chapters:Array.isArray(subject.chapters)?subject.chapters.map(chapter=>({...chapter})):[]}));
    let social=nextSubjects.find(subject=>typeof subject.name==='string' && ['social science','social studies','sst'].includes(subject.name.trim().toLocaleLowerCase()));
    if (!social) { social={id:`social-${Date.now()}-${Math.random()}`,name:'Social Science',chapters:[]}; nextSubjects.push(social); }
    const known=new Set(social.chapters.map(chapter=>normalizeSyllabusChapter(chapter.name)));
    let addedChapters=0, addedNotes=0; const nextItems=[...subjectItems], now=new Date().toISOString();
    for (const entry of socialRevision) {
      const chapterName=`${entry.section}: ${entry.title}`, key=normalizeSyllabusChapter(chapterName);
      if (!known.has(key)) { social.chapters.push({id:`social-ch-${entry.section}-${entry.n}-${Date.now()}-${Math.random()}`,name:chapterName,done:false}); known.add(key); addedChapters++; }
      const sourceKey=`ncert-social-${entry.section === 'Economics' ? 'economics' : 'political-science'}-2026-27-ch-${entry.n}`;
      if (!nextItems.some(item=>item.subjectId===social.id && item.sourceKey===sourceKey)) {
        const note={id:`social-note-${entry.section}-${entry.n}-${Date.now()}-${Math.random()}`,subjectId:social.id,type:'note',title:`${entry.section} Ch ${entry.n}: ${entry.title}`,content:`${entry.text}\n\nSource: ${entry.file}, PDF pages ${entry.pages}. Review the textbook for details.`,tag:'social-science',favorite:false,createdAt:now,updatedAt:now,sourceKey}; note.content=detailedRevisionContent(note) || note.content; nextItems.push(note); addedNotes++;
      }
    }
    localStorage.setItem('sf-subjects',JSON.stringify(nextSubjects)); wroteSubjects=true;
    localStorage.setItem('sf-subject-items',JSON.stringify(nextItems)); subjects=nextSubjects; subjectItems=nextItems; renderSubjects();
    status.textContent=addedNotes || addedChapters ? `Added ${addedChapters} chapters and ${addedNotes} notes. Open Social Science → subject workspace → Notes.` : 'These Social Science chapters and notes are already added.';
  } catch {
    subjects=previousSubjects; subjectItems=previousItems;
    if (wroteSubjects) { try { if (oldSubjects===null) localStorage.removeItem('sf-subjects'); else localStorage.setItem('sf-subjects',oldSubjects); if (oldItems===null) localStorage.removeItem('sf-subject-items'); else localStorage.setItem('sf-subject-items',oldItems); } catch {} }
    status.textContent='Could not add Social Science material. Check device storage and your existing data before retrying.';
  }
});

// Original practice questions based on the supplied chapters, not textbook exercises.
const bookPractice = {
 maths: {
  2:[['Find the zeroes of x² − 9.','Factor: (x − 3)(x + 3) = 0. The zeroes are 3 and −3.'],['For 2x² − 6x + 4, find the sum and product of zeroes.','For ax² + bx + c: sum = −b/a = 3 and product = c/a = 2.']],
  3:[['Solve x + y = 7 and x − y = 1.','Add the equations: 2x = 8, so x = 4 and y = 3.'],['When do two linear equations have infinitely many solutions?','When their graphs are the same line, so every point on that line satisfies both equations.']],
  4:[['Solve x² − 7x + 12 = 0.','(x − 3)(x − 4) = 0, so x = 3 or 4.'],['How many real roots does x² + 1 = 0 have?','D = b² − 4ac = −4 < 0, so it has no real roots.']],
  5:[['Find the 8th term of 4, 7, 10, …','a = 4, d = 3. a₈ = 4 + 7×3 = 25.'],['Find the sum of the first 10 positive integers.','a = 1, d = 1. S₁₀ = 10/2 × (2 + 9) = 55.']],
  6:[['If DE ∥ BC, AD = 3, DB = 2 and AE = 6, find EC.','AD/DB = AE/EC, so 3/2 = 6/EC and EC = 4.'],['What does AA similarity mean?','If two angles of one triangle equal two corresponding angles of another, the triangles are similar.']],
  7:[['Find the distance between (1, 2) and (4, 6).','Distance = √[(4−1)² + (6−2)²] = √25 = 5.'],['Find the midpoint of (−2, 4) and (6, 2).','Midpoint = ((−2+6)/2, (4+2)/2) = (2, 3).']],
  8:[['In a right triangle with opposite side 5 and hypotenuse 13, find sin θ.','sin θ = opposite/hypotenuse = 5/13.'],['If sin θ = 3/5 for an acute angle, find cos θ.','cos²θ = 1 − 9/25 = 16/25. Since θ is acute, cos θ = 4/5.']],
  9:[['At ground level, a tower is 15 m away and its angle of elevation is 45°. Find its height.','tan 45° = h/15 = 1, so h = 15 m.'],['What is an angle of depression?','The angle between the horizontal and the line of sight to an object below the observer.']],
  10:[['A tangent touches a circle at A and OA is its radius. Find the angle between OA and the tangent.','The radius at the point of contact is perpendicular to the tangent, so the angle is 90°.'],['PA and PB are tangents from P. If PA = 9 cm, find PB.','Tangents from the same external point are equal, so PB = 9 cm.']],
  11:[['Find the area of a 90° sector of radius 4 cm.','Area = (90/360)π(4²) = 4π cm².'],['Find the arc length of a 180° sector of radius 7 cm.','Arc length = (180/360)×2π×7 = 7π cm.']],
  12:[['Find the volume of a cylinder of radius 2 cm and height 5 cm.','V = πr²h = π×4×5 = 20π cm³.'],['Why is a shared face excluded from exposed surface area?','It lies inside the joined object, so it is not part of the outer surface.']],
  13:[['Find the mean for values 2 and 4 with frequencies 1 and 3.','Mean = (1×2 + 3×4)/(1+3) = 14/4 = 3.5.'],['What is cumulative frequency?','It is the running total of the frequencies up to and including a class.']],
  14:[['A fair die is rolled. Find the probability of an odd number.','Favourable outcomes are 1, 3 and 5. P = 3/6 = 1/2.'],['If P(E) = 0.3, find P(not E).','Complement rule: P(not E) = 1 − 0.3 = 0.7.']]
 },
 social: {
  'political-science-1':[['Give one prudential reason for power sharing.','It can reduce conflict among social groups and support political stability.'],['Distinguish horizontal and vertical power sharing.','Horizontal sharing is among institutions at the same level; vertical sharing is among different levels of government.']],
  'political-science-2':[['What is federalism?','A system in which the constitution divides governmental powers between different levels of government.'],['What is decentralisation?','It is the transfer of powers and responsibilities to local levels of government.']],
  'political-science-3':[['What is meant by gender division?','It refers to socially assigned unequal roles and opportunities, not merely biological differences.'],['Why does caste alone not decide every election?','Voters have different identities and concerns, and consider parties, candidates and issues as well.']],
  'political-science-4':[['State two functions of political parties.','They contest elections and present policies; they may also form government or act as opposition.'],['Name one challenge faced by political parties.','Lack of internal democracy can limit ordinary members’ participation in decisions.']],
  'political-science-5':[['How can citizens hold a democratic government accountable?','They can question decisions and choose or replace representatives through elections, alongside institutional checks.'],['Does political equality automatically eliminate economic inequality?','No. Equal voting rights do not by themselves ensure equal income or wealth.']],
  'economics-1':[['What is per capita income?','Total income divided by population. It is an average, not a measure of distribution.'],['Why consider health and education alongside income?','Development also concerns quality of life, and income alone does not show access to these facilities.']],
  'economics-2':[['Give an example of each economic sector.','Farming is primary, manufacturing cloth is secondary, and transport is tertiary.'],['Explain disguised unemployment.','More workers are engaged than are needed, so some could leave without reducing output.']],
  'economics-3':[['What is collateral?','An asset a borrower offers as security that the lender may use if the loan is not repaid under its terms.'],['How does money help exchange?','It acts as a medium of exchange, avoiding the need for a double coincidence of wants in barter.']]
 }
};
$('#import-book-practice')?.addEventListener('click',()=>{
  const status=$('#import-book-practice-status'); let oldSubjects, oldItems, wroteSubjects=false; const previousSubjects=subjects,previousItems=subjectItems;
  try {
    oldSubjects=localStorage.getItem('sf-subjects'); oldItems=localStorage.getItem('sf-subject-items');
    const nextSubjects=subjects.map(subject=>({...subject,chapters:Array.isArray(subject.chapters)?subject.chapters.map(chapter=>({...chapter})):[]}));
    const getSubject=(name,aliases)=>{let found=nextSubjects.find(s=>typeof s.name==='string'&&aliases.includes(s.name.trim().toLocaleLowerCase())); if(!found){found={id:`practice-${Date.now()}-${Math.random()}`,name,chapters:[]};nextSubjects.push(found)} return found;};
    const math=getSubject('Mathematics',['mathematics','maths','math']), social=getSubject('Social Science',['social science','social studies','sst']);
    const nextItems=[...subjectItems], now=new Date().toISOString(); let added=0;
    function addQuestions(subject,entry,kind,pairs) {
      const chapter=kind==='maths'?entry.title:`${entry.section}: ${entry.title}`;
      const known=new Set(subject.chapters.map(c=>normalizeSyllabusChapter(c.name)));
      if (!known.has(normalizeSyllabusChapter(chapter))) subject.chapters.push({id:`practice-ch-${Date.now()}-${Math.random()}`,name:chapter,done:false});
      pairs.forEach(([question,answer],index)=>{
        const key=`book-practice-${kind}-${entry.n}-${index+1}`;
        if(nextItems.some(item=>item.subjectId===subject.id && item.sourceKey===key)) return;
        const source=kind==='maths'?`jemh1${String(entry.n).padStart(2,'0')}.pdf`:entry.file;
        nextItems.push({id:`practice-${Date.now()}-${Math.random()}`,subjectId:subject.id,type:'quiz',title:`${chapter}: ${question}`.slice(0,180),content:`${answer}\n\nSource chapter: ${source}. Question created for practice.`,tag:'practice',favorite:false,createdAt:now,updatedAt:now,sourceKey:key}); added++;
      });
    }
    mathsRevision.forEach(entry=>addQuestions(math,entry,'maths',bookPractice.maths[entry.n]||[]));
    socialRevision.forEach(entry=>{const section=entry.section==='Economics'?'economics':'political-science'; addQuestions(social,entry,section,bookPractice.social[`${section}-${entry.n}`]||[])});
    localStorage.setItem('sf-subjects',JSON.stringify(nextSubjects)); wroteSubjects=true; localStorage.setItem('sf-subject-items',JSON.stringify(nextItems));
    subjects=nextSubjects; subjectItems=nextItems; renderSubjects();
    status.textContent=added?`Added ${added} questions with answers. Open Mathematics or Social Science → subject workspace → Quizzes.`:'These practice questions are already added. Open the subject workspace → Quizzes.';
  } catch { subjects=previousSubjects; subjectItems=previousItems; if(wroteSubjects){try{if(oldSubjects===null)localStorage.removeItem('sf-subjects');else localStorage.setItem('sf-subjects',oldSubjects);if(oldItems===null)localStorage.removeItem('sf-subject-items');else localStorage.setItem('sf-subject-items',oldItems)}catch{}} status.textContent='Could not add practice. Check device storage and existing data before retrying.'; }
});

// Original introductory revision content, not represented as textbook excerpts.
const scienceStarter = [
 ['Chemistry','Chemical Reaction and Equations','A chemical reaction forms new substances. Signs may include a colour or temperature change, a gas, or a precipitate. A balanced equation has equal numbers of atoms of each element on both sides.','Balance: H₂ + O₂ → H₂O.','2H₂ + O₂ → 2H₂O. Count four H atoms and two O atoms on each side.'],
 ['Chemistry','Acid, Bases and Salt','Acids produce H⁺ ions in aqueous solution; bases produce OH⁻ ions in aqueous solution. The pH scale describes acidity and basicity. Neutralisation between an acid and a base can form salt and water.','What is produced by hydrochloric acid reacting with sodium hydroxide?','Sodium chloride and water: HCl + NaOH → NaCl + H₂O.'],
 ['Chemistry','Metal and Non Metals','Metals commonly conduct heat and electricity and can be malleable. Non-metals have varied properties. Metals can react with oxygen, water or acids depending on their reactivity; there are exceptions to general properties.','What happens when magnesium burns in oxygen?','Magnesium forms magnesium oxide: 2Mg + O₂ → 2MgO.'],
 ['Chemistry','Carbon and its Compounds','Carbon forms covalent bonds by sharing electrons. Its tetravalency and ability to bond with itself allow chains, branches and rings. A homologous series has related compounds with the same functional group and similar chemical properties.','What is the molecular formula of methane?','CH₄: one carbon atom is covalently bonded to four hydrogen atoms.'],
 ['Biology','Life Processes','Life processes include nutrition, respiration, transport and excretion. Plants make food by photosynthesis, while organisms release energy from food through respiration. Transport systems move substances and excretion removes metabolic wastes.','What is the role of stomata?','Stomata are pores that allow gas exchange and also allow water vapour to escape.'],
 ['Biology','Control and Coordination','Nervous tissue transmits signals through neurons. A reflex action is a rapid response involving a reflex arc. Hormones act as chemical messengers; plants also coordinate responses using growth regulators.','What is a reflex action?','A rapid, automatic response to a stimulus, such as withdrawing a hand from a hot object.'],
 ['Biology','How do Organisms Reproduce?','Asexual reproduction involves one parent and can produce genetically similar offspring. Sexual reproduction involves fusion of gametes and can create variation. Reproductive health includes understanding contraception and preventing infections.','How does sexual reproduction generate variation?','Offspring receive genetic material from two parents, creating new combinations of traits.'],
 ['Biology','Heredity','Heredity is the transmission of traits from parents to offspring. Genes are units of inheritance; different forms of a gene are called alleles. A dominant allele can be expressed in a heterozygous combination.','In a Tt cross with tt, what fraction of offspring is expected to be tt?','Tt × tt gives Tt and tt in equal expected proportions, so 1/2 are tt.'],
 ['Biology','Our Environment','An ecosystem includes organisms and their physical environment. Food chains show transfer of energy through trophic levels. Decomposers break down dead material; non-biodegradable waste can persist in the environment.','Why are food chains generally short?','Only a fraction of energy is transferred to the next trophic level, leaving less energy available at higher levels.'],
 ['Physics','Light','Reflection follows the laws that the incident and reflected rays and the normal lie in one plane, and the angles of incidence and reflection are equal. Refraction changes the direction of light when it passes between media at different speeds.','What is the angle of reflection when the angle of incidence is 30°?','30°, measured from the normal to the reflecting surface.'],
 ['Physics','Human Eye and Colourful World','The eye focuses incoming light on the retina. Common vision defects include myopia and hypermetropia; suitable lenses can correct them. Dispersion separates white light into colours, while scattering contributes to the blue appearance of the sky.','Which lens is used to correct myopia?','A concave (diverging) lens helps focus distant objects on the retina.'],
 ['Physics','Electricity','Electric current is the rate of flow of charge: I = Q/t. Potential difference is work done per unit charge. Ohm’s law states V = IR when physical conditions such as temperature remain constant.','A 4 Ω resistor has 2 A current. Find the potential difference.','V = IR = 2 × 4 = 8 V.'],
 ['Physics','Magnetic Effects of Electric Current','Electric current produces a magnetic field. A current-carrying conductor in a magnetic field can experience a force. Electric motors use this effect; electromagnetic induction involves a changing magnetic field producing current in a suitable circuit.','What is the function of an electric motor?','It converts electrical energy into mechanical energy using the force on a current-carrying conductor in a magnetic field.']
];
$('#import-science-material')?.addEventListener('click',()=>{
 const status=$('#import-science-status');let oldSubjects,oldItems,wrote=false;const previousSubjects=subjects,previousItems=subjectItems;
 try{
  oldSubjects=localStorage.getItem('sf-subjects');oldItems=localStorage.getItem('sf-subject-items');const nextSubjects=subjects.map(s=>({...s,chapters:Array.isArray(s.chapters)?s.chapters.map(c=>({...c})):[]}));
  let science=nextSubjects.find(s=>typeof s.name==='string'&&s.name.trim().toLocaleLowerCase()==='science');if(!science){science={id:`science-${Date.now()}-${Math.random()}`,name:'Science',chapters:[]};nextSubjects.push(science)}
  const nextItems=[...subjectItems],known=new Set(science.chapters.map(c=>normalizeSyllabusChapter(c.name))),now=new Date().toISOString();let notes=0,questions=0;
  scienceStarter.forEach(([section,title,content,question,answer],index)=>{
   const chapter=`${section}: ${title}`,key=normalizeSyllabusChapter(chapter);if(!known.has(key)){science.chapters.push({id:`science-ch-${index}-${Date.now()}`,name:chapter,done:false});known.add(key)}
   const noteKey=`science-starter-note-${index}`;if(!nextItems.some(item=>item.subjectId===science.id&&item.sourceKey===noteKey)){nextItems.push({id:`science-note-${index}-${Date.now()}`,subjectId:science.id,type:'note',title:chapter,content:`${content}\n\nThese are introductory original revision notes, not a complete textbook chapter. Check your textbook and syllabus.`,tag:'science',favorite:false,createdAt:now,updatedAt:now,sourceKey:noteKey});notes++}
   const quizKey=`science-starter-quiz-${index}`;if(!nextItems.some(item=>item.subjectId===science.id&&item.sourceKey===quizKey)){nextItems.push({id:`science-quiz-${index}-${Date.now()}`,subjectId:science.id,type:'quiz',title:`${title}: ${question}`.slice(0,180),content:answer,tag:'practice',favorite:false,createdAt:now,updatedAt:now,sourceKey:quizKey});questions++}
  });
  localStorage.setItem('sf-subjects',JSON.stringify(nextSubjects));wrote=true;localStorage.setItem('sf-subject-items',JSON.stringify(nextItems));subjects=nextSubjects;subjectItems=nextItems;renderSubjects();status.textContent=notes||questions?`Added ${notes} introductory notes and ${questions} practice questions. Open Science workspace → Notes or Quizzes.`:'Science introductory notes and practice are already added.';
 }catch{subjects=previousSubjects;subjectItems=previousItems;if(wrote){try{if(oldSubjects===null)localStorage.removeItem('sf-subjects');else localStorage.setItem('sf-subjects',oldSubjects);if(oldItems===null)localStorage.removeItem('sf-subject-items');else localStorage.setItem('sf-subject-items',oldItems)}catch{}}status.textContent='Could not add Science material. Check storage and existing data before retrying.'}
});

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
      row.append(checkbox, label);
      const lesson = mathsRevision.find(entry => normalizeSyllabusChapter(entry.title) === normalizeSyllabusChapter(chapter.name));
      const socialLesson = socialRevision.find(entry => normalizeSyllabusChapter(`${entry.section}: ${entry.title}`) === normalizeSyllabusChapter(chapter.name));
      const note = subjectItems.find(item => item.subjectId === subject.id && ((lesson && item.sourceKey === `ncert-maths-2026-27-ch-${lesson.n}`) || (socialLesson && item.sourceKey === `ncert-social-${socialLesson.section === 'Economics' ? 'economics' : 'political-science'}-2026-27-ch-${socialLesson.n}`)));
      if (note) { const open = document.createElement('button'); open.type = 'button'; open.textContent = 'View notes'; open.setAttribute('aria-label', `View notes for ${chapter.name}`);
        open.addEventListener('click', () => { selectedSubjectType = 'note'; setSubjectWorkspace(subject.id); location.hash = '#subject-workspace'; requestAnimationFrame(() => { const target = [...document.querySelectorAll('#subject-items .subject-resource')].find(item => item.dataset.itemId === note.id); if (target) { const revision = target.querySelector('.revision-note'); if (revision) revision.open=true; target.scrollIntoView({block:'start'}); } }); }); row.append(open); }
      row.append(remove); chapters.append(row);
    });
    const form = document.createElement('form'); form.className = 'task-form chapter-form';
    const input = document.createElement('input'); input.placeholder = 'Add a chapter...'; input.maxLength = 120; input.required = true; input.setAttribute('aria-label', `New chapter for ${subject.name}`);
    const add = document.createElement('button'); add.type = 'submit'; add.textContent = '+'; add.setAttribute('aria-label', 'Add chapter');
    form.append(input, add); form.addEventListener('submit', event => { event.preventDefault(); const value = input.value.trim(); if (!value) return; subject.chapters.push({ id: `${Date.now()}-${Math.random()}`, name: value, done: false }); storage.set('sf-subjects', subjects); renderSubjects(subject.id); });
    const openWorkspace = document.createElement('button'); openWorkspace.type = 'button'; openWorkspace.className = 'dark-button subject-open'; openWorkspace.textContent = 'Open subject workspace ↗';
    openWorkspace.addEventListener('click', () => { setSubjectWorkspace(subject.id); location.hash = '#subject-workspace'; });
    body.append(openWorkspace, chapters, form);
    if (!subject.id.startsWith('default-')) { const removeSubject = document.createElement('button'); removeSubject.type = 'button'; removeSubject.className = 'remove-subject'; removeSubject.textContent = 'Remove subject'; removeSubject.addEventListener('click', () => { if (subjectItems.some(item => item.subjectId === subject.id)) { window.alert('This subject has workspace items. Remove those items first; nothing was deleted.'); return; } if (!window.confirm(`Remove ${subject.name} and its chapters?`)) return; subjects = subjects.filter(item => item.id !== subject.id); saveSubjects(); }); body.append(removeSubject); }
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

// Subject-specific items are separate from legacy global notes/cards; no old data is moved.
let selectedSubjectId = null, selectedSubjectType = 'note', editingSubjectItem = null;
const subjectTypeLabels = {note:'Note',pdf:'PDF link',quiz:'Quiz',flashcard:'Flashcard',exam:'Exam'};
const subjectTypeHelp = {
  note:['Title','Note text','Save a note for this subject.'],
  pdf:['Title','HTTPS PDF link','Save a link to a PDF. Files and annotations are not uploaded or stored here.'],
  quiz:['Question','Answer / explanation','Create one question and its answer.'],
  flashcard:['Question','Answer','Create a subject-specific question and answer.'],
  exam:['Exam name','Exam date (YYYY-MM-DD)','Save an exam date for this subject.']
};
function setSubjectWorkspace(id) {
  const subject = subjects.find(item => item.id === id);
  if (!subject) { location.hash = '#subjects'; return; }
  selectedSubjectId = id;
  try { sessionStorage.setItem('sf-active-subject', id); } catch {}
  $('#subject-workspace-title').textContent = subject.name;
  resetSubjectEditor(); renderSubjectWorkspace();
}
function resetSubjectEditor() {
  editingSubjectItem = null; $('#subject-item-form').reset();
  $('#subject-item-save').textContent = 'Add item ↗'; $('#subject-item-cancel').hidden = true;
  $('#subject-item-status').textContent = '';
}
function updateSubjectHelp() {
  const help = subjectTypeHelp[selectedSubjectType];
  $('#subject-item-title-label').textContent = help[0]; $('#subject-item-content-label').textContent = help[1];
  $('#subject-type-help').textContent = help[2];
  const copyLabels = {note:'Copy general quick note',flashcard:'Copy general flashcards',exam:'Copy general exam'};
  const copyButton = $('#subject-copy-general'); copyButton.hidden = !copyLabels[selectedSubjectType];
  copyButton.textContent = copyLabels[selectedSubjectType] || '';
  document.querySelectorAll('#subject-tabs button').forEach(btn => { const active = btn.dataset.type === selectedSubjectType; btn.classList.toggle('active',active); btn.setAttribute('aria-pressed',String(active)); });
}
function writeSubjectItems(next) {
  try { localStorage.setItem('sf-subject-items', JSON.stringify(next)); subjectItems = next; return true; }
  catch { $('#subject-item-status').textContent = 'Could not save on this device. Your existing items were not changed.'; return false; }
}
// Format only the bundled revision notes without changing saved note text or edits.
const mathsRevisionHeadings = {
  2:['Core idea','Key formula','Worked example'], 3:['Core idea','Methods','Worked example'],
  4:['Core idea','Discriminant & formula','Worked example'], 5:['Core idea','Sum formula','Worked example'],
  6:['Core idea','Key theorem','Worked example'], 7:['Distance & midpoint','Section formula','Worked example'],
  8:['Trigonometric ratios','Reciprocal ratios','Identities & values'], 9:['Key terms','How to solve','Worked example'],
  10:['Core idea','Key theorem','Worked example'], 11:['Sector formulas','Segment area','Worked example'],
  12:['Approach','Formulas','Remember'], 13:['Mean','Median','Mode'], 14:['Formula','Key facts','Worked example']
};
// Additional original explanations and practice, keyed to each supplied chapter.
const mathsRevisionDetail = {
  2:['A zero is an input, not the value of the polynomial: if p(2) = 0, then 2 is a zero. A quadratic graph may meet the x-axis at two, one or no points.','Find the zeroes of x² − 7x + 10. Answer: (x − 2)(x − 5) = 0, so the zeroes are 2 and 5. Their sum is 7 and product is 10.'],
  3:['In substitution, isolate one variable and replace it in the other equation. In elimination, add or subtract suitable multiples of the equations to remove one variable.','Solve x + y = 9 and x − y = 3. Adding gives 2x = 12, so x = 6; substitute to get y = 3.'],
  4:['The discriminant tells the nature of real roots before solving. When factorising, each factor must be set equal to zero; check the solutions in the original equation.','Solve x² − 4x + 3 = 0. Factor as (x − 1)(x − 3) = 0, so x = 1 or x = 3.'],
  5:['Find the common difference by subtracting any term from the next. Be careful: aₙ finds one term, while Sₙ adds the first n terms.','For 3, 7, 11, … find a₁₀ and S₁₀. Here a = 3 and d = 4; a₁₀ = 39 and S₁₀ = 10/2 × (3 + 39) = 210.'],
  6:['When writing a similarity statement, keep corresponding vertices in the same order. Ratios must compare corresponding sides, not arbitrary sides.','If DE ∥ BC, AD = 2, DB = 3 and AE = 4, find EC. Using 2/3 = 4/EC gives EC = 6.'],
  7:['In the internal section formula, the coefficient of each endpoint uses the opposite part of the stated ratio. A midpoint is the special case 1:1.','Find the midpoint of (2, 4) and (6, 8). Average the x-coordinates and the y-coordinates separately: (4, 6).'],
  8:['Opposite and adjacent sides depend on the chosen angle; the hypotenuse is always opposite the right angle. A ratio is undefined when its denominator is zero.','A right triangle has opposite side 3, adjacent side 4 and hypotenuse 5. Then sin θ = 3/5, cos θ = 4/5 and tan θ = 3/4.'],
  9:['Draw the horizontal through the observer’s eye, not automatically through the ground. Add or subtract the observer’s eye height if a question supplies it.','A tower is viewed at 45° from 20 m away at ground level. tan 45° = height/20 = 1, so the height is 20 m.'],
  10:['Join the centre to each point of contact when proving a tangent result. Radius–tangent perpendicularity creates right angles useful in triangle proofs.','PA and PB are tangents from P to a circle. If PA = 6 cm, PB = 6 cm because tangent lengths from the same external point are equal.'],
  11:['A sector is a fraction θ/360 of the full circle. For a minor segment, subtract the triangle area from that sector; use the appropriate region in the question.','For r = 14 cm and θ = 90°, the arc length is 7π cm and sector area is 49π cm².'],
  12:['Sketch the combined solid and mark the parts that are actually exposed. Do not count a circular face shared by two attached solids in the outer surface area.','Find the volume of a cylinder with r = 3 cm and h = 5 cm: V = πr²h = 45π cm³.'],
  13:['For grouped data, identify the median class using N/2 and cumulative frequency; the modal class has the highest frequency. Convert class intervals to continuous boundaries where needed.','Class marks 5 and 15 have frequencies 2 and 3. Mean = (2×5 + 3×15)/(2+3) = 11.'],
  14:['First list all equally likely outcomes. The complement of an event contains outcomes where the event does not happen; the two probabilities add to 1.','For a fair six-sided die, P(number greater than 4) = 2/6 = 1/3, since the favourable outcomes are 5 and 6.']
};
const socialRevisionDetail = {
  'political-science-1':['Horizontal sharing distributes power among institutions such as the legislature, executive and judiciary; checks and balances help prevent concentration of authority. Vertical sharing is among different levels of government.','Why is power sharing desirable? It can reduce social conflict (a prudential reason) and gives people a role in government (a moral reason).'],
  'political-science-2':['The Union List contains subjects of national importance, the State List covers specified state subjects, and the Concurrent List contains subjects on which both can legislate subject to constitutional rules.','Give one difference between federal and unitary government: in a federation constitutional powers are divided between levels, while a unitary system places principal authority at the centre.'],
  'political-science-3':['Social divisions can be expressed democratically through demands for equality. The important distinction is between seeking equal rights and using identity to exclude or dominate others.','Why is caste alone insufficient to predict election results? Constituencies contain different groups, and voters may consider party, candidates and other issues as well.'],
  'political-science-4':['The ruling party or coalition forms the government, while opposition parties question policies and hold the government to account. Parties can also help people access government and welfare schemes.','Name two party functions: contesting elections and presenting policies. Name one challenge: lack of internal democracy.'],
  'political-science-5':['Evaluate both procedures and results: whether citizens can question decision-making matters, but elections do not automatically eliminate poverty or inequality.','Why is a democracy called accountable? Citizens can question representatives and replace a government through elections, alongside other institutional checks.'],
  'economics-1':['Average income divides total income by population, so two places with the same average can still have very different distributions. Access to education and health can change quality of life.','If two people earn ₹10 and ₹30, their average income is ₹20. The average does not tell us how equally the income is shared.'],
  'economics-2':['A farmer growing cotton, a factory making cloth and a shop selling clothes illustrate linked primary, secondary and tertiary activities. A single product can depend on all three sectors.','What is disguised unemployment? More workers are engaged than the work requires, so removing some workers would not reduce output.'],
  'economics-3':['A loan’s effect depends on interest, collateral and the borrower’s ability to repay. Formal sources are supervised, while informal terms can vary greatly.','Why can credit be risky? If earnings are insufficient and interest accumulates, repayment may require further borrowing and deepen debt.']
};
function revisionExtraFor(item, maths, social) {
  if (maths) return mathsRevisionDetail[maths.n];
  if (social) return socialRevisionDetail[`${social.section === 'Economics' ? 'economics' : 'political-science'}-${social.n}`];
  return null;
}
function revisionNoteFor(item) {
  if (item.type !== 'note' || typeof item.sourceKey !== 'string') return null;
  const maths = mathsRevision.find(entry => item.sourceKey === `ncert-maths-2026-27-ch-${entry.n}`);
  if (maths) return {extra:revisionExtraFor(item,maths,null), text:maths.text, source:`Source: jemh1${String(maths.n).padStart(2,'0')}.pdf, PDF page ${maths.page}. Review the textbook for details.`, headings:mathsRevisionHeadings[maths.n]};
  const social = socialRevision.find(entry => item.sourceKey === `ncert-social-${entry.section === 'Economics' ? 'economics' : 'political-science'}-2026-27-ch-${entry.n}`);
  if (social) return {extra:revisionExtraFor(item,null,social), text:social.text, source:`Source: ${social.file}, PDF pages ${social.pages}. Review the textbook for details.`, headings:['Core idea','Key points','Remember','Quick check']};
  return null;
}
function detailedRevisionContent(item) {
  const revision=revisionNoteFor(item); if (!revision?.extra) return null;
  return `${revision.text}\n\nUnderstand more: ${revision.extra[0]}\n\nPractice (created for revision): ${revision.extra[1]}\n\n${revision.source}`;
}
// Upgrade only untouched bundled notes; a student's edits, favourites and metadata stay intact.
function upgradeUneditedRevisionNotes() {
  let changed=false;
  const next=subjectItems.map(item=>{
    const revision=revisionNoteFor(item); if (!revision || item.content !== `${revision.text}\n\n${revision.source}`) return item;
    const content=detailedRevisionContent(item); if (!content) return item; changed=true; return {...item,content};
  });
  if (changed) { try { localStorage.setItem('sf-subject-items',JSON.stringify(next)); subjectItems=next; } catch { /* Keep the original notes if storage is unavailable. */ } }
}
upgradeUneditedRevisionNotes();
function renderRevisionSections(container, item, revision) {
  const canonical = `${revision.text}\n\n${revision.source}`, detailed = detailedRevisionContent(item);
  if (item.content !== canonical && item.content !== detailed) {
    const edited = document.createElement('p'); edited.className='revision-edited'; edited.textContent=item.content; container.append(edited); return;
  }
  revision.text.split('\n').forEach((paragraph,index) => {
    if (!paragraph.trim()) return;
    const section = document.createElement('section'); section.className='revision-section';
    if (paragraph.startsWith('Example:')) section.classList.add('revision-example');
    if (paragraph.startsWith('Review:')) section.classList.add('revision-check');
    const heading = document.createElement('h4'); heading.textContent=revision.headings[index] || 'Key points';
    const text=paragraph.replace(/^(Example|Review):\s*/, '');
    const pieces=text.split(/([.!?])\s+(?=[A-Z])/); const sentences=[];
    for (let i=0;i<pieces.length;i+=2) { const sentence=(pieces[i]+(pieces[i+1] || '')).trim(); if (sentence) sentences.push(sentence); }
    let body;
    if (sentences.length > 1 && index > 0 && !section.classList.contains('revision-example') && !section.classList.contains('revision-check')) {
      body=document.createElement('ul'); sentences.forEach(sentence=>{const li=document.createElement('li'); li.textContent=sentence; body.append(li);});
    } else { body=document.createElement('p'); body.textContent=text; }
    section.append(heading,body); container.append(section);
  });
  if (item.content === detailed && revision.extra) {
    [['Understand more',revision.extra[0]],['Practice • with answer',revision.extra[1]]].forEach(([label,text])=>{
      const section=document.createElement('section'); section.className='revision-section'; if (label.startsWith('Practice')) section.classList.add('revision-check');
      const title=document.createElement('h4'); title.textContent=label; const paragraph=document.createElement('p'); paragraph.textContent=text; section.append(title,paragraph); container.append(section);
    });
  }
  const source = document.createElement('p'); source.className='revision-source'; source.textContent=revision.source; container.append(source);
}
function renderSubjectWorkspace() {
  updateSubjectHelp(); const area = $('#subject-items'); area.replaceChildren();
  let items = subjectItems.filter(item => item.subjectId === selectedSubjectId && item.type === selectedSubjectType);
  if ($('#subject-item-filter').value === 'favorites') items = items.filter(item => item.favorite);
  const sort = $('#subject-item-sort').value;
  items.sort((a,b) => sort === 'name' ? a.title.localeCompare(b.title) : sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt) : b.updatedAt.localeCompare(a.updatedAt));
  if (!items.length) { const empty = document.createElement('p'); empty.className = 'journey-note'; empty.textContent = 'No items here yet. Add one above.'; area.append(empty); return; }
  items.forEach(item => {
    const row = document.createElement('article'); row.className = 'toolkit-item subject-resource'; row.dataset.itemId = item.id;
    const revision = revisionNoteFor(item); let revisionDetails;
    if (revision) { revisionDetails = document.createElement('details'); revisionDetails.className='revision-note'; const heading = document.createElement('summary'); heading.textContent=item.title; revisionDetails.append(heading); row.append(revisionDetails); }
    else { const title = document.createElement('strong'); title.textContent = item.title; row.append(title); }
    const meta = document.createElement('p'); meta.className='revision-meta'; meta.textContent = `${item.tag ? '#' + item.tag + ' · ' : ''}Updated ${item.updatedAt.slice(0,10)}`; (revisionDetails || row).append(meta);
    if (typeof item.sourcePdfId === 'string' && typeof item.sourcePdfName === 'string' && Array.isArray(item.sourcePages)) {
      const pages = item.sourcePages.filter(value => Number.isSafeInteger(value) && value > 0).slice(0,50);
      const source = document.createElement('p'); source.textContent = `Source: ${item.sourcePdfName}${pages.length ? ' · pages ' + pages.join(', ') : ''}`; row.append(source);
      const open = document.createElement('button'); open.type = 'button'; open.textContent = 'Open original PDF';
      open.addEventListener('click', async () => {
        try { const record = await pdfStoreOperation('readonly',store => store.get(item.sourcePdfId)); if (!record || record.subjectId !== selectedSubjectId) throw new Error('Missing original');
          $('#pdf-study-panel').open = true; await loadSubjectPdf(record.bytes,record.name,record.id);
          if (pdfUi.doc && pages.length && pages[0] <= pdfUi.doc.numPages) { pdfUi.page = pages[0]; await renderPdfPage(); }
          $('#pdf-study-panel').scrollIntoView({block:'start'});
        } catch { pdfStatus('Original PDF is not available on this device.'); $('#pdf-study-panel').open = true; }
      }); row.append(open);
    }
    if (item.type === 'pdf') {
      try { const url = new URL(item.content); if (url.protocol !== 'https:') throw new Error('Unsafe URL'); const link = document.createElement('a'); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.className = 'toolkit-link'; link.textContent = 'Open PDF link ↗'; row.append(link); }
      catch { const error = document.createElement('p'); error.textContent = 'Invalid PDF link.'; row.append(error); }
    } else if (item.type === 'quiz' || item.type === 'flashcard') {
      const details = document.createElement('details'); const summary = document.createElement('summary'); summary.textContent = 'Show answer'; const answer = document.createElement('p'); answer.textContent = item.content; details.append(summary,answer); row.append(details);
    } else if (revisionDetails) { renderRevisionSections(revisionDetails,item,revision); } else if (item.type === 'note' && /^science-starter-note-\d+$/.test(item.sourceKey || '')) { const body = document.createElement('p'); body.className='revision-edited'; body.textContent=item.content; row.append(body); } else { const body = document.createElement('p'); body.style.whiteSpace = 'pre-wrap'; body.textContent = item.content; row.append(body); }
    const actions = document.createElement('div'); actions.className = 'subject-resource-actions';
    const favorite = document.createElement('button'); favorite.type = 'button'; favorite.textContent = item.favorite ? '★ Favorite' : '☆ Favorite'; favorite.setAttribute('aria-pressed',String(item.favorite));
    favorite.addEventListener('click', () => { const now = new Date().toISOString(); if (writeSubjectItems(subjectItems.map(current => current.id === item.id ? {...current, favorite:!current.favorite, updatedAt:now} : current))) renderSubjectWorkspace(); });
    const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Edit'; edit.addEventListener('click', () => { editingSubjectItem = item.id; $('#subject-item-title').value = item.title; $('#subject-item-content').value = item.content; $('#subject-item-tag').value = item.tag; $('#subject-item-save').textContent = 'Save changes ↗'; $('#subject-item-cancel').hidden = false; $('#subject-item-title').focus(); });
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Delete'; remove.addEventListener('click', () => { if (window.confirm(`Delete “${item.title}”?`) && writeSubjectItems(subjectItems.filter(current => current.id !== item.id))) { if (editingSubjectItem === item.id) resetSubjectEditor(); renderSubjectWorkspace(); } });
    actions.append(favorite,edit,remove); row.append(actions); area.append(row);
  });
}
$('#subject-copy-general').addEventListener('click', () => {
  if (!selectedSubjectId) return;
  let source = [];
  if (selectedSubjectType === 'note') { const note = $('#notes-input').value.trim(); if (note && note.length <= 12000) source = [{title:'Quick note',content:note}]; }
  else if (selectedSubjectType === 'flashcard') source = flashcards.filter(card => typeof card.question === 'string' && card.question.trim() && card.question.length <= 180 && typeof card.answer === 'string' && card.answer.trim() && card.answer.length <= 12000).map(card => ({title:card.question.trim(),content:card.answer.trim()}));
  else if (selectedSubjectType === 'exam' && exam && typeof exam.name === 'string' && typeof exam.date === 'string') source = [{title:exam.name,content:exam.date}];
  if (!source.length) { $('#subject-item-status').textContent = 'No matching general items are available to copy.'; return; }
  if (!window.confirm(`Copy ${source.length} ${source.length === 1 ? 'item' : 'items'} into this subject? Originals will stay where they are.`)) return;
  const now = new Date().toISOString();
  const additions = source.map((item,index) => ({id:`subject-copy-${Date.now()}-${index}-${Math.random()}`, subjectId:selectedSubjectId, type:selectedSubjectType, title:item.title, content:item.content, tag:'', favorite:false, createdAt:now, updatedAt:now}));
  if (writeSubjectItems([...subjectItems,...additions])) { $('#subject-item-status').textContent = `Copied ${additions.length} ${additions.length === 1 ? 'item' : 'items'}. Originals were kept.`; renderSubjectWorkspace(); }
});
$('#subject-tabs').addEventListener('click', event => { const button = event.target.closest('button[data-type]'); if (!button || !subjectTypeLabels[button.dataset.type]) return; selectedSubjectType = button.dataset.type; resetSubjectEditor(); renderSubjectWorkspace(); });
['subject-item-filter','subject-item-sort'].forEach(id => document.getElementById(id).addEventListener('change',renderSubjectWorkspace));
$('#subject-item-cancel').addEventListener('click',resetSubjectEditor);
$('#subject-item-form').addEventListener('submit', event => {
  event.preventDefault(); const title = $('#subject-item-title').value.trim(), content = $('#subject-item-content').value.trim(), tag = $('#subject-item-tag').value.trim();
  if (!selectedSubjectId || !title || !content || title.length > 180 || content.length > 12000 || tag.length > 50) { $('#subject-item-status').textContent = 'Please fill out the required fields.'; return; }
  if (selectedSubjectType === 'pdf') { try { if (new URL(content).protocol !== 'https:') throw new Error('protocol'); } catch { $('#subject-item-status').textContent = 'Please use a valid HTTPS PDF link.'; return; } }
  if (selectedSubjectType === 'exam' && (!/^\d{4}-\d{2}-\d{2}$/.test(content) || !Number.isFinite(Date.parse(content)) || new Date(content).toISOString().slice(0,10) !== content)) { $('#subject-item-status').textContent = 'Use YYYY-MM-DD for the exam date.'; return; }
  const now = new Date().toISOString(); const original = subjectItems.find(item => item.id === editingSubjectItem && item.subjectId === selectedSubjectId && item.type === selectedSubjectType);
  const item = {...(original || {}),id:original?.id || `subject-${Date.now()}-${Math.random()}`,subjectId:selectedSubjectId,type:selectedSubjectType,title,content,tag,favorite:original?.favorite || false,createdAt:original?.createdAt || now,updatedAt:now};
  const next = original ? subjectItems.map(current => current.id === original.id ? item : current) : [...subjectItems,item];
  if (writeSubjectItems(next)) { resetSubjectEditor(); $('#subject-item-status').textContent = 'Saved on this device.'; renderSubjectWorkspace(); }
});
try { const savedSubject = sessionStorage.getItem('sf-active-subject'); if (savedSubject && subjects.some(subject => subject.id === savedSubject)) setSubjectWorkspace(savedSubject); else if (location.hash === '#subject-workspace') location.hash = '#subjects'; } catch { if (location.hash === '#subject-workspace') location.hash = '#subjects'; }

// Increase this version when a future web update should be announced.
const APP_UPDATE_VERSION = '2026-12-15-private-backup';
const updatePopup = $('#update-popup');
if (updatePopup && !window.StudyUpdater && storage.get('sf-update-seen', '') !== APP_UPDATE_VERSION) {
  updatePopup.hidden = false;
  $('#update-now').focus();
  $('#update-now').addEventListener('click', () => {
    storage.set('sf-update-seen', APP_UPDATE_VERSION);
    updatePopup.hidden = true;
    window.location.reload();
  });
  $('#update-later').addEventListener('click', () => { updatePopup.hidden = true; });
}

// Planning and motivation features use only local device storage.
const localDay = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
let exam = storage.get('sf-exam', null);
function renderExam() {
  const box = $('#exam-display'); if (!box) return; box.replaceChildren();
  if (!exam || !exam.name || !/^\d{4}-\d{2}-\d{2}$/.test(exam.date)) return;
  const today = new Date(); const nowDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [year, month, day] = exam.date.split('-').map(Number); const days = Math.round((Date.UTC(year, month - 1, day) - nowDay) / 86400000);
  const card = document.createElement('div'); card.className = 'exam-result';
  const title = document.createElement('strong'); title.textContent = exam.name;
  const count = document.createElement('p'); count.textContent = days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} to go · ${exam.date}` : days === 0 ? 'Your exam is today. You’ve got this!' : `This exam date has passed · ${exam.date}`;
  card.append(title, count);
  const calendarHint = document.createElement('p'); calendarHint.className = 'calendar-hint'; calendarHint.textContent = 'Add this exam to your calendar. You will review it before saving.';
  const links = document.createElement('div'); links.className = 'calendar-links';
  const start = new Date(Date.UTC(year, month - 1, day)); const next = new Date(Date.UTC(year, month - 1, day + 1));
  const compact = date => `${date.getUTCFullYear()}${String(date.getUTCMonth()+1).padStart(2,'0')}${String(date.getUTCDate()).padStart(2,'0')}`;
  const google = new URL('https://calendar.google.com/calendar/render'); google.searchParams.set('action','TEMPLATE'); google.searchParams.set('text',exam.name); google.searchParams.set('dates',`${compact(start)}/${compact(next)}`);
  const outlook = new URL('https://outlook.live.com/calendar/0/deeplink/compose'); outlook.searchParams.set('subject',exam.name); outlook.searchParams.set('startdt',`${exam.date}T00:00:00`); outlook.searchParams.set('enddt',`${next.toISOString().slice(0,10)}T00:00:00`); outlook.searchParams.set('allday','true');
  [[google, 'Add to Google Calendar'], [outlook, 'Add to Outlook']].forEach(([url,label]) => { const link=document.createElement('a'); link.href=url.toString(); link.textContent=label; link.rel='noopener noreferrer'; links.append(link); });
  card.append(calendarHint, links);
  if (days > 0) { const list = document.createElement('ul'); ['Start with your hardest topics', 'Review notes and practise questions', 'Rest and do a light final review'].forEach(text => { const item = document.createElement('li'); item.textContent = text; list.append(item); }); card.append(list); }
  const remove = document.createElement('button'); remove.className = 'exam-remove'; remove.type = 'button'; remove.textContent = 'Remove exam'; remove.addEventListener('click', () => { exam = null; storage.set('sf-exam', null); renderExam(); }); card.append(remove); box.append(card);
}
$('#exam-form')?.addEventListener('submit', event => { event.preventDefault(); const name = $('#exam-name').value.trim(), date = $('#exam-date').value; if (!name || !date) return; exam = {name, date}; storage.set('sf-exam', exam); renderExam(); });
renderExam();
let habitDays = storage.get('sf-habit-days', []); if (!Array.isArray(habitDays)) habitDays = [];
function renderHabit() {
  const button = $('#habit-button'); if (!button) return;
  const today = localDay(new Date()); const days = [...new Set(habitDays)].sort();
  let streak = 0; let cursor = new Date(); if (!days.includes(today)) cursor.setDate(cursor.getDate() - 1);
  while (days.includes(localDay(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }
  $('#habit-total').textContent = days.length; $('#habit-streak').textContent = streak;
  $('#habit-badge').textContent = days.length >= 7 ? '✳' : days.length >= 1 ? '✦' : '✧';
  $('#badge-label').textContent = days.length >= 7 ? '7-DAY MILESTONE' : days.length >= 1 ? 'FIRST STEP' : 'START HERE';
  button.disabled = days.includes(today); button.textContent = button.disabled ? 'Today is complete ✓' : 'Mark today studied ↗';
  $('#habit-message').textContent = button.disabled ? 'Nice work showing up today!' : 'A fresh start is always waiting for you.';
}
$('#habit-button')?.addEventListener('click', () => { const today = localDay(new Date()); if (!habitDays.includes(today)) habitDays.push(today); storage.set('sf-habit-days', habitDays); renderHabit(); }); renderHabit();
let wellnessTimer = null;
$('#wellness-button')?.addEventListener('click', () => { const button = $('#wellness-button'); if (wellnessTimer) { clearTimeout(wellnessTimer); wellnessTimer = null; button.textContent = 'Start reminder ↗'; $('#wellness-message').textContent = 'Reminder cancelled.'; return; } const minutes = Number($('#wellness-minutes').value); $('#wellness-message').textContent = `Reminder set for ${minutes} minutes. Keep the app open.`; button.textContent = 'Cancel reminder'; wellnessTimer = setTimeout(() => { wellnessTimer = null; button.textContent = 'Start reminder ↗'; $('#wellness-message').textContent = 'Time for a break! Stretch, rest your eyes and drink some water.'; window.alert('Time for a break! Stretch, rest your eyes and drink some water.'); }, minutes * 60000); });
let audioContext, noiseSource, noiseGain;
$('#sound-button')?.addEventListener('click', async () => { const button = $('#sound-button'); try { if (noiseSource) { noiseSource.stop(); noiseSource.disconnect(); noiseSource = null; button.textContent = 'Play white noise ↗'; button.setAttribute('aria-pressed', 'false'); return; } const AudioCtx = window.AudioContext || window.webkitAudioContext; if (!AudioCtx) throw new Error('not supported'); audioContext = audioContext || new AudioCtx(); await audioContext.resume(); const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 2, audioContext.sampleRate); const data = buffer.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1; noiseSource = audioContext.createBufferSource(); noiseGain = audioContext.createGain(); noiseGain.gain.value = Number($('#sound-volume').value); noiseSource.buffer = buffer; noiseSource.loop = true; noiseSource.connect(noiseGain).connect(audioContext.destination); noiseSource.start(); button.textContent = 'Stop white noise ■'; button.setAttribute('aria-pressed', 'true'); $('#sound-message').textContent = ''; } catch { $('#sound-message').textContent = 'Sorry, this device cannot play the focus sound.'; } });
$('#sound-volume')?.addEventListener('input', event => { if (noiseGain) noiseGain.gain.value = Number(event.target.value); });

let flashcards = storage.get('sf-flashcards', []); if (!Array.isArray(flashcards)) flashcards = [];
let clips = storage.get('sf-clips', []); if (!Array.isArray(clips)) clips = [];
let practiceIndex = 0;
function renderCards() {
  const list = $('#card-list'); if (!list) return; list.replaceChildren();
  if (!flashcards.length) { const p = document.createElement('p'); p.className = 'journey-note'; p.textContent = 'No cards yet. Add your first one above.'; list.append(p); }
  flashcards.forEach(card => { const details = document.createElement('details'); details.className = 'toolkit-item'; const summary = document.createElement('summary'); summary.textContent = card.question; const answer = document.createElement('p'); answer.textContent = card.answer; const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove card'; remove.addEventListener('click', () => { flashcards = flashcards.filter(item => item.id !== card.id); storage.set('sf-flashcards', flashcards); renderCards(); renderPractice(); }); details.append(summary, answer, remove); list.append(details); });
}
$('#card-form')?.addEventListener('submit', event => { event.preventDefault(); const question = $('#card-question').value.trim(), answer = $('#card-answer').value.trim(); if (!question || !answer) return; flashcards.push({id: `${Date.now()}-${Math.random()}`, question, answer, explanation: $('#card-explanation').value.trim()}); storage.set('sf-flashcards', flashcards); event.target.reset(); renderCards(); renderPractice(); });
let practiceMode = 'short';
function renderPractice() {
  const area = $('#practice-area'); if (!area) return; area.replaceChildren();
  if (!flashcards.length) { const p = document.createElement('p'); p.className = 'journey-note'; p.textContent = 'Add a flashcard to start practising.'; area.append(p); return; }
  practiceIndex %= flashcards.length; const card = flashcards[practiceIndex];
  const modeLabel = document.createElement('label'); modeLabel.className = 'practice-mode'; modeLabel.textContent = 'Practice format ';
  const mode = document.createElement('select'); mode.setAttribute('aria-label', 'Practice format');
  [['short','Short answer'],['blank','Fill in the blank'],['choice','Multiple choice'],['match','Matching']].forEach(([value, label]) => { const option = document.createElement('option'); option.value = value; option.textContent = label; option.selected = value === practiceMode; mode.append(option); });
  mode.addEventListener('change', () => { practiceMode = mode.value; renderPractice(); }); modeLabel.append(mode); area.append(modeLabel);
  const q = document.createElement('p'); q.className = 'practice-question'; q.textContent = practiceMode === 'blank' ? `${card.question} — ______` : card.question;
  const form = document.createElement('form'); const answers = [...new Set(flashcards.map(item => item.answer))];
  let input;
  if (practiceMode === 'choice' || practiceMode === 'match') {
    if (answers.length < 2) { const p = document.createElement('p'); p.className = 'journey-note'; p.textContent = 'Add at least two flashcards with different answers to use this format.'; area.append(q, p); return; }
    input = document.createElement('select'); input.className = 'practice-answer'; input.required = true; input.setAttribute('aria-label', 'Choose your answer');
    const prompt = document.createElement('option'); prompt.value = ''; prompt.textContent = practiceMode === 'match' ? 'Match this term to an answer...' : 'Choose an answer...'; input.append(prompt);
    const choices = [card.answer, ...answers.filter(answer => answer !== card.answer).sort(() => Math.random() - .5).slice(0, 3)].sort(() => Math.random() - .5);
    choices.forEach(answer => { const option = document.createElement('option'); option.value = answer; option.textContent = answer; input.append(option); });
  } else { input = document.createElement('input'); input.className = 'practice-answer'; input.placeholder = 'Type your answer...'; input.setAttribute('aria-label', 'Your answer'); input.required = true; }
  const actions = document.createElement('div'); actions.className = 'practice-actions'; const check = document.createElement('button'); check.type = 'submit'; check.className = 'dark-button'; check.textContent = 'Check answer ↗'; const next = document.createElement('button'); next.type = 'button'; next.className = 'secondary-button'; next.textContent = 'Next card ↗'; actions.append(check, next);
  const feedback = document.createElement('p'); feedback.className = 'practice-feedback'; feedback.setAttribute('aria-live', 'polite');
  form.append(input, actions, feedback); form.addEventListener('submit', event => { event.preventDefault(); const normalize = value => value.trim().toLocaleLowerCase().replace(/\s+/g, ' '); feedback.textContent = (normalize(input.value) === normalize(card.answer) ? 'Exactly right! ✦' : `Compare with your answer: ${card.answer}`) + (card.explanation ? `\nExplanation: ${card.explanation}` : ''); feedback.style.whiteSpace = 'pre-wrap'; }); next.addEventListener('click', () => { practiceIndex = (practiceIndex + 1) % flashcards.length; renderPractice(); }); area.append(q, form);
}
function renderClips() { const list = $('#clip-list'); if (!list) return; list.replaceChildren(); clips.forEach(clip => { const item = document.createElement('div'); item.className = 'toolkit-item'; const title = document.createElement('strong'); title.textContent = clip.title; const content = document.createElement('p'); content.textContent = clip.content; const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove clip'; remove.addEventListener('click', () => { clips = clips.filter(c => c.id !== clip.id); storage.set('sf-clips', clips); renderClips(); }); item.append(title, content, remove); list.append(item); }); }
$('#clip-form')?.addEventListener('submit', event => { event.preventDefault(); const title = $('#clip-title').value.trim(), content = $('#clip-content').value.trim(); if (!title || !content) return; clips.push({id: `${Date.now()}-${Math.random()}`, title, content}); storage.set('sf-clips', clips); event.target.reset(); renderClips(); });
function refreshSearchSubjects() {
  const select = $('#search-subject'), previous = select.value; select.replaceChildren();
  [['all','All subjects'],['general','General / unassigned'],...subjects.map(subject => [subject.id,subject.name])].forEach(([value,label]) => { const option = document.createElement('option'); option.value = value; option.textContent = label; select.append(option); });
  if ([...select.options].some(option => option.value === previous)) select.value = previous;
}
function runStudySearch() {
  const query = $('#search-query').value.trim().toLocaleLowerCase(), type = $('#search-type').value, sort = $('#search-sort').value;
  const subject = $('#search-subject').value, tag = $('#search-tag').value.trim().toLocaleLowerCase(), from = $('#search-from').value, to = $('#search-to').value, favorites = $('#search-favorites').value === 'favorites';
  const subjectNames = new Map(subjects.map(item => [item.id,item.name]));
  const entries = [
    {type:'Note',text:$('#notes-input').value,route:'notes',favorite:storage.get('sf-note-pinned',false) === true},
    {type:'Formatted note',text:$('#rich-note')?.innerText || '',route:'notes'},
    ...tasks.map(item => ({type:'Task',text:item.text,route:'tasks',tags:item.tags || [],favorite:!!item.pinned})),
    ...subjects.flatMap(subject => [{type:'Subject',text:subject.name,route:'subjects',subjectId:subject.id}, ...subject.chapters.map(chapter => ({type:'Chapter',text:`${subject.name}: ${chapter.name}`,route:'subjects',subjectId:subject.id}))]),
    ...flashcards.map(card => ({type:'Flashcard',text:`${card.question} — ${card.answer}`,route:'flashcards'})),
    ...clips.map(clip => ({type:'Study clip',text:`${clip.title}: ${clip.content}`,route:'clips'})),
    ...subjectItems.filter(item => subjectNames.has(item.subjectId)).map(item => ({type:subjectTypeLabels[item.type],text:`${item.title} — ${item.content}`,route:'subject-workspace',subjectId:item.subjectId,itemType:item.type,tags:item.tag ? [item.tag] : [],favorite:item.favorite,date:item.updatedAt}))
  ];
  const matches = entries.filter(item => item.text && (!query || item.text.toLocaleLowerCase().includes(query)) && (type === 'all' || item.type === type) && (subject === 'all' || (subject === 'general' ? !item.subjectId : item.subjectId === subject)) && (!tag || (item.tags || []).some(value => value.toLocaleLowerCase().includes(tag))) && (!favorites || item.favorite) && (!from || (item.date && item.date.slice(0,10) >= from)) && (!to || (item.date && item.date.slice(0,10) <= to)));
  if (sort === 'name') matches.sort((a,b) => a.text.localeCompare(b.text));
  if (sort === 'recent' || sort === 'oldest') matches.sort((a,b) => { if (!a.date) return b.date ? 1 : 0; if (!b.date) return -1; return sort === 'recent' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date); });
  const results = $('#search-results'); results.replaceChildren();
  if (!matches.length) { const p = document.createElement('p'); p.className = 'journey-note'; p.textContent = 'No matches found.'; results.append(p); }
  matches.slice(0, 30).forEach(match => { const item = document.createElement('div'); item.className = 'toolkit-item'; const title = document.createElement('strong'); title.textContent = `${match.type}${match.subjectId ? ' · ' + (subjectNames.get(match.subjectId) || '') : ''}${match.favorite ? ' ★' : ''}`; const text = document.createElement('p'); text.textContent = match.text.length > 250 ? `${match.text.slice(0, 250)}…` : match.text; const open = document.createElement('a'); open.className = 'toolkit-link'; open.href = `#${match.route}`; open.textContent = 'Open ↗'; if (match.route === 'subject-workspace') open.addEventListener('click', () => { selectedSubjectType = match.itemType; setSubjectWorkspace(match.subjectId); }); item.append(title, text, open); results.append(item); });
}
$('#search-form')?.addEventListener('submit', event => { event.preventDefault(); runStudySearch(); });
['search-type','search-sort','search-subject','search-tag','search-from','search-to','search-favorites'].forEach(id => document.getElementById(id)?.addEventListener(id === 'search-tag' ? 'input' : 'change', runStudySearch));
refreshSearchSubjects(); window.addEventListener('hashchange', () => { if (location.hash === '#search') refreshSearchSubjects(); });
renderCards(); renderPractice(); renderClips();

let mindmap = storage.get('sf-mindmap', {root:'', nodes:[]});
if (!mindmap || !Array.isArray(mindmap.nodes)) mindmap = {root:'',nodes:[]};
function renderMindmap() { const display = $('#mindmap-display'); if (!display) return; display.replaceChildren(); const root = document.createElement('div'); root.className = 'mindmap-center'; root.textContent = mindmap.root || 'Your central idea'; display.append(root); const nodes = document.createElement('div'); nodes.className = 'mindmap-nodes'; mindmap.nodes.forEach(node => { const chip = document.createElement('div'); chip.className = 'mindmap-node'; const text = document.createElement('span'); text.textContent = node.text; const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label', `Remove ${node.text}`); remove.addEventListener('click', () => { mindmap.nodes = mindmap.nodes.filter(item => item.id !== node.id); storage.set('sf-mindmap', mindmap); renderMindmap(); }); chip.append(text, remove); nodes.append(chip); }); display.append(nodes); $('#mindmap-root').value = mindmap.root; }
$('#mindmap-root-form')?.addEventListener('submit', event => { event.preventDefault(); const text = $('#mindmap-root').value.trim(); if (!text) return; mindmap.root = text; storage.set('sf-mindmap', mindmap); renderMindmap(); });
$('#mindmap-node-form')?.addEventListener('submit', event => { event.preventDefault(); const input = $('#mindmap-node'); const text = input.value.trim(); if (!text) return; mindmap.nodes.push({id:`${Date.now()}-${Math.random()}`,text}); input.value = ''; storage.set('sf-mindmap', mindmap); renderMindmap(); });
let vocabulary = storage.get('sf-vocabulary', []); if (!Array.isArray(vocabulary)) vocabulary = [];
function renderVocabulary() { const list = $('#vocab-list'); if (!list) return; list.replaceChildren(); if (!vocabulary.length) { const empty = document.createElement('p'); empty.className='journey-note'; empty.textContent='Your word list is empty. Add your first word above.'; list.append(empty); } vocabulary.forEach(item => { const row = document.createElement('div'); row.className='toolkit-item'; const title=document.createElement('strong'); title.textContent=item.word; const meaning=document.createElement('p'); meaning.textContent=item.meaning; const actions=document.createElement('div'); actions.className='vocab-actions'; const speak=document.createElement('button'); speak.type='button'; speak.textContent='🔊 Pronounce'; speak.addEventListener('click', () => { if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) { window.alert('Pronunciation is not supported on this device.'); return; } window.speechSynthesis.cancel(); const utterance=new SpeechSynthesisUtterance(item.word); utterance.lang=item.language; window.speechSynthesis.speak(utterance); }); const remove=document.createElement('button'); remove.type='button'; remove.textContent='Remove'; remove.addEventListener('click', () => { vocabulary=vocabulary.filter(word => word.id !== item.id); storage.set('sf-vocabulary',vocabulary); renderVocabulary(); }); actions.append(speak,remove); row.append(title,meaning,actions); list.append(row); }); }
$('#vocab-form')?.addEventListener('submit', event => { event.preventDefault(); const word=$('#vocab-word').value.trim(), meaning=$('#vocab-meaning').value.trim(); if (!word || !meaning) return; vocabulary.push({id:`${Date.now()}-${Math.random()}`,word,meaning,language:$('#vocab-language').value}); storage.set('sf-vocabulary',vocabulary); event.target.reset(); renderVocabulary(); });
renderMindmap(); renderVocabulary();

let userProfile = storage.get('sf-profile', {name:'', grade:'', goal:''});
if (!userProfile || typeof userProfile !== 'object') userProfile = {name:'', grade:'', goal:''};
function renderProfile() {
  const name = typeof userProfile.name === 'string' && userProfile.name.trim() ? userProfile.name.trim() : 'Study buddy';
  document.querySelectorAll('.profile-name').forEach(el => { el.textContent = name; });
  document.querySelectorAll('.profile-initial').forEach(el => { el.textContent = Array.from(name)[0].toLocaleUpperCase(); });
  if (!$('#profile-form')) return;
  $('#profile-name-input').value = userProfile.name || '';
  $('#profile-class-input').value = userProfile.grade || '';
  $('#profile-goal-input').value = userProfile.goal || '';
  $('#profile-class-display').textContent = userProfile.grade || 'Make this space yours.';
}
$('#profile-form')?.addEventListener('submit', event => { event.preventDefault(); userProfile = {name:$('#profile-name-input').value.trim(),grade:$('#profile-class-input').value.trim(),goal:$('#profile-goal-input').value.trim()}; storage.set('sf-profile', userProfile); renderProfile(); $('#profile-saved').textContent = 'Profile saved on this device ✦'; });
$('#profile-refresh')?.addEventListener('click', () => { if (window.StudyUpdater && typeof window.StudyUpdater.checkForUpdates === 'function') window.StudyUpdater.checkForUpdates(); else window.location.reload(); });
renderProfile();

let challenge = storage.get('sf-challenge', null);
function renderChallenge() {
  const display = $('#challenge-display'); if (!display) return; display.replaceChildren(); if (!challenge || !Array.isArray(challenge.days)) return;
  const card = document.createElement('div'); card.className='challenge-card';
  const title = document.createElement('h3'); title.textContent=challenge.name;
  const progress = document.createElement('p'); const done = challenge.days.length >= challenge.target; progress.textContent = done ? `Amazing work! You reached ${challenge.target} study days ✦` : `${challenge.days.length} of ${challenge.target} study days complete`;
  const track = document.createElement('div'); track.className='progress-track'; track.setAttribute('role','progressbar'); track.setAttribute('aria-label','Challenge progress'); track.setAttribute('aria-valuemin','0'); track.setAttribute('aria-valuemax',String(challenge.target)); track.setAttribute('aria-valuenow',String(Math.min(challenge.days.length,challenge.target))); const fill=document.createElement('span'); fill.style.width=`${Math.min(100,challenge.days.length / challenge.target * 100)}%`; track.append(fill);
  const actions=document.createElement('div'); actions.className='challenge-actions'; const mark=document.createElement('button'); mark.type='button'; mark.className='dark-button'; const today=localDay(new Date()); mark.disabled=done || challenge.days.includes(today); mark.textContent=done ? 'Challenge complete ✓' : mark.disabled ? 'Today is complete ✓' : 'Mark today complete ↗'; mark.addEventListener('click', () => { const date=localDay(new Date()); if (!challenge.days.includes(date) && challenge.days.length < challenge.target) challenge.days.push(date); storage.set('sf-challenge',challenge); renderChallenge(); });
  const remove=document.createElement('button'); remove.type='button'; remove.className='challenge-remove'; remove.textContent='Remove challenge'; remove.addEventListener('click', () => { if (!window.confirm('Remove this challenge and its progress?')) return; challenge=null; storage.set('sf-challenge',null); renderChallenge(); }); actions.append(mark,remove); card.append(title,progress,track,actions); display.append(card);
}
$('#challenge-form')?.addEventListener('submit', event => { event.preventDefault(); const name=$('#challenge-name').value.trim(); if (!name) return; if (challenge && !window.confirm('Replace your current challenge and its progress?')) return; challenge={name,target:Number($('#challenge-target').value),days:[]}; storage.set('sf-challenge',challenge); event.target.reset(); renderChallenge(); });
renderChallenge();

function renderHomeSummary() {
  if (!$('#home-summary')) return;
  const remainingTasks = tasks.filter(task => !task.done).length;
  $('#home-tasks').textContent = `${remainingTasks} ${remainingTasks === 1 ? 'task' : 'tasks'} to do`;
  if (exam && exam.name && /^\d{4}-\d{2}-\d{2}$/.test(exam.date)) { const [year,month,day]=exam.date.split('-').map(Number), now=new Date(); const days=Math.round((Date.UTC(year,month-1,day)-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000); $('#home-exam').textContent=days > 0 ? `${exam.name} · ${days} days to go` : days === 0 ? `${exam.name} · today` : `${exam.name} · date passed`; } else $('#home-exam').textContent='Add an exam date';
  const streak=$('#habit-streak').textContent; $('#home-streak').textContent=`${streak} ${streak === '1' ? 'day' : 'days'} · keep going`;
}
renderHomeSummary();
document.addEventListener('submit', () => setTimeout(renderHomeSummary, 0));
document.addEventListener('change', () => setTimeout(renderHomeSummary, 0));
document.addEventListener('click', () => setTimeout(renderHomeSummary, 0));

const themeSelect = $('#theme-select');
function applyTheme(theme) { const dark = theme === 'dark'; document.body.classList.toggle('dark', dark); if (themeSelect) themeSelect.value = dark ? 'dark' : 'light'; }
applyTheme(storage.get('sf-theme', 'light'));
themeSelect?.addEventListener('change', () => { storage.set('sf-theme', themeSelect.value); applyTheme(themeSelect.value); });
const quickToggle = $('#quick-toggle'), quickMenu = $('#quick-menu');
$('#home-quick-add')?.addEventListener('click', () => { if (quickMenu.hidden) quickToggle.click(); quickMenu.querySelector('a')?.focus(); });
quickToggle?.addEventListener('click', () => { const opening = quickMenu.hidden; quickMenu.hidden = !opening; quickToggle.setAttribute('aria-expanded', String(opening)); $('#home-quick-add')?.setAttribute('aria-expanded', String(opening)); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && quickMenu && !quickMenu.hidden) { quickMenu.hidden = true; quickToggle.setAttribute('aria-expanded', 'false'); $('#home-quick-add')?.setAttribute('aria-expanded', 'false'); quickToggle.focus(); } });
document.addEventListener('click', event => { if (quickMenu && !quickMenu.hidden && !event.target.closest('.quick-actions') && !event.target.closest('#home-quick-add')) { quickMenu.hidden = true; quickToggle.setAttribute('aria-expanded', 'false'); $('#home-quick-add')?.setAttribute('aria-expanded', 'false'); } });
quickMenu?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { quickMenu.hidden = true; quickToggle.setAttribute('aria-expanded', 'false'); $('#home-quick-add')?.setAttribute('aria-expanded', 'false'); const target = link.getAttribute('href'); if (target === '#study-ai') $('#ai-action').value = 'quiz'; setTimeout(() => { const field = target === '#tasks' ? $('#task-input') : target === '#flashcards' ? $('#card-question') : target === '#study-ai' ? $('#ai-input') : $('#notes-input'); field?.focus(); }, 50); }));
const tour = [
  ['Welcome to Super Fortnight', 'Your cozy place for studying, planning and making progress.'],
  ['Find your way around', 'Use the bottom tabs for the main pages and the workspace menu for every tool.'],
  ['Plan your day', 'Add tasks, pin important ones, and track exams and your study habits.'],
  ['Practise your way', 'Create flashcards, try practice questions and keep your notes close.'],
  ['Make it yours', 'Open Settings to set your name and choose a light or dark appearance.']
];
let tourIndex = 0; const tourOverlay = $('#tour-overlay');
function renderTour() { $('#tour-step-label').textContent = `GETTING STARTED · ${tourIndex + 1} / ${tour.length}`; $('#tour-title').textContent = tour[tourIndex][0]; $('#tour-description').textContent = tour[tourIndex][1]; $('#tour-next').textContent = tourIndex === tour.length - 1 ? 'Let’s go ↗' : 'Next ↗'; }
function endTour() { tourOverlay.hidden = true; storage.set('sf-tour-complete', true); }
if (tourOverlay && !storage.get('sf-tour-complete', false)) { renderTour(); tourOverlay.hidden = false; }
$('#tour-next')?.addEventListener('click', () => { if (tourIndex === tour.length - 1) endTour(); else { tourIndex++; renderTour(); } });
$('#tour-skip')?.addEventListener('click', endTour);

let pinnedNote = storage.get('sf-note-pinned', false) === true;
function renderPinnedNote() {
  const note = $('#notes-input'), card = $('#home-pinned-note'), button = $('#pin-note'); if (!note || !card || !button) return;
  button.textContent = pinnedNote ? '★ Unpin from dashboard' : '☆ Pin to dashboard'; button.setAttribute('aria-pressed', String(pinnedNote));
  card.hidden = !pinnedNote; const text = note.value.trim(); $('#home-pinned-note-text').textContent = text ? (text.length > 180 ? `${text.slice(0,180)}…` : text) : 'Your pinned note is empty. Tap to write something.';
}
$('#pin-note')?.addEventListener('click', () => { pinnedNote = !pinnedNote; storage.set('sf-note-pinned', pinnedNote); renderPinnedNote(); });
$('#notes-input')?.addEventListener('input', renderPinnedNote); renderPinnedNote();

// Pulling down at the top checks for updates without reloading or discarding form input.
let refreshStart = null, refreshDistance = 0;
document.addEventListener('touchstart', event => {
  if (event.touches.length !== 1 || window.scrollY > 0 || event.target.closest('input,textarea,select,button,.sidebar,.update-overlay,.bottom-nav')) return;
  refreshStart = {x:event.touches[0].clientX,y:event.touches[0].clientY}; refreshDistance = 0;
}, {passive:true});
document.addEventListener('touchmove', event => {
  if (!refreshStart || event.touches.length !== 1 || window.scrollY > 0) return;
  const dx = event.touches[0].clientX - refreshStart.x, dy = event.touches[0].clientY - refreshStart.y;
  if (Math.abs(dx) > Math.abs(dy)) { refreshStart = null; $('#refresh-indicator').hidden = true; return; }
  refreshDistance = dy; const indicator = $('#refresh-indicator'); indicator.hidden = dy < 45; indicator.textContent = dy >= 100 ? '↑ Release to check for updates' : '↓ Pull to check for updates';
}, {passive:true});
document.addEventListener('touchend', () => {
  if (!refreshStart) return; const shouldCheck = refreshDistance >= 100; refreshStart = null; refreshDistance = 0; const indicator = $('#refresh-indicator');
  if (!shouldCheck) { indicator.hidden = true; return; }
  if (window.StudyUpdater && typeof window.StudyUpdater.checkForUpdates === 'function') { indicator.hidden = true; window.StudyUpdater.checkForUpdates(); }
  else { indicator.hidden = false; indicator.textContent = 'Open Profile → Check for updates to refresh.'; setTimeout(() => { indicator.hidden = true; }, 3500); }
}, {passive:true});
document.addEventListener('touchcancel', () => { refreshStart = null; refreshDistance = 0; $('#refresh-indicator').hidden = true; }, {passive:true});

// Only a small safe formatting subset is persisted; pasted content is plain text.
function sanitizeRichNote(html) {
  const template = document.createElement('template'); template.innerHTML = html;
  const allowed = new Set(['B','STRONG','I','EM','U','BR','DIV','P','UL','OL','LI']);
  function clean(parent) { for (const child of Array.from(parent.childNodes)) { if (child.nodeType === Node.TEXT_NODE) continue; if (child.nodeType !== Node.ELEMENT_NODE) { child.remove(); continue; } if (['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH'].includes(child.tagName)) { child.remove(); continue; } clean(child); if (!allowed.has(child.tagName)) { child.replaceWith(...Array.from(child.childNodes)); continue; } for (const attr of Array.from(child.attributes)) child.removeAttribute(attr.name); } }
  clean(template.content); return template.innerHTML;
}
const richEditor = $('#rich-note');
if (richEditor) {
  richEditor.innerHTML = sanitizeRichNote(storage.get('sf-rich-note', ''));
  richEditor.addEventListener('input', () => { storage.set('sf-rich-note', sanitizeRichNote(richEditor.innerHTML)); $('#rich-note-status').textContent = 'Saved on this device'; });
  richEditor.addEventListener('paste', event => { event.preventDefault(); const text = (event.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, text); });
  document.querySelectorAll('.rich-toolbar button').forEach(button => { button.addEventListener('mousedown', event => event.preventDefault()); button.addEventListener('click', () => { richEditor.focus(); document.execCommand(button.dataset.format, false, null); storage.set('sf-rich-note', sanitizeRichNote(richEditor.innerHTML)); }); });
}

// Explicit allow-list: never exports authentication tokens, provider keys, or arbitrary storage.
const backupKeys = ['sf-tasks','sf-sessions','sf-notes','sf-note-pinned','sf-rich-note','sf-subjects','sf-exam','sf-habit-days','sf-flashcards','sf-clips','sf-mindmap','sf-vocabulary','sf-profile','sf-challenge','sf-theme','sf-subject-items'];
function isBackupValueValid(key, value) {
  const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.length <= 12000;
  const bool = v => typeof v === 'boolean';
  const maybeText = v => v === undefined || text(v);
  const list = (v, check) => Array.isArray(v) && v.length <= 3000 && v.every(check);
  const chapter = c => obj(c) && text(c.id) && text(c.name) && bool(c.done);
  switch (key) {
    case 'sf-subject-items': return list(value, v => obj(v) && text(v.id) && text(v.subjectId) && ['note','pdf','quiz','flashcard','exam'].includes(v.type) && text(v.title) && text(v.content) && text(v.tag) && bool(v.favorite) && text(v.createdAt) && text(v.updatedAt));
    case 'sf-notes': case 'sf-rich-note': return typeof value === 'string' && value.length <= 250000;
    case 'sf-theme': return value === 'light' || value === 'dark';
    case 'sf-note-pinned': return bool(value);
    case 'sf-sessions': return Number.isSafeInteger(value) && value >= 0;
    case 'sf-habit-days': return list(value, v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v));
    case 'sf-tasks': return list(value, v => obj(v) && text(v.id) && text(v.text) && bool(v.done) && (v.pinned === undefined || bool(v.pinned)) && (v.tags === undefined || list(v.tags,text)) && (v.priority === undefined || ['low','normal','high'].includes(v.priority)));
    case 'sf-subjects': return list(value, v => obj(v) && text(v.id) && text(v.name) && list(v.chapters,chapter));
    case 'sf-flashcards': return list(value, v => obj(v) && text(v.id) && text(v.question) && text(v.answer) && maybeText(v.explanation));
    case 'sf-clips': return list(value, v => obj(v) && text(v.id) && text(v.title) && text(v.content));
    case 'sf-vocabulary': return list(value, v => obj(v) && text(v.id) && text(v.word) && text(v.meaning) && text(v.language));
    case 'sf-exam': return value === null || (obj(value) && text(value.name) && typeof value.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.date));
    case 'sf-mindmap': return obj(value) && text(value.root) && list(value.nodes, v => obj(v) && text(v.id) && text(v.text));
    case 'sf-profile': return obj(value) && maybeText(value.name) && maybeText(value.grade) && maybeText(value.goal);
    case 'sf-challenge': return value === null || (obj(value) && text(value.name) && [3,7,14,30].includes(value.target) && list(value.days, v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)));
    default: return false;
  }
}
// Version 2 adds original PDFs. Legacy version 1 backups remain supported and never delete PDFs.
function encodeBackupBytes(bytes) {
  const array = new Uint8Array(bytes); let result = '';
  for (let offset = 0; offset < array.length; offset += 32766) result += btoa(String.fromCharCode(...array.subarray(offset,offset+32766)));
  return result;
}
function decodeBackupBytes(encoded) {
  if (typeof encoded !== 'string' || encoded.length > Math.ceil(PDF_SIZE_LIMIT / 3) * 4 || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) throw new Error('Invalid PDF data');
  const raw = atob(encoded), bytes = new Uint8Array(raw.length); for (let i=0;i<raw.length;i++) bytes[i] = raw.charCodeAt(i);
  if (bytes.length < 5 || bytes.length > PDF_SIZE_LIMIT || String.fromCharCode(...bytes.subarray(0,5)) !== '%PDF-') throw new Error('Invalid PDF');
  return bytes;
}
async function validateBackupPdfs(pdfs) {
  if (!Array.isArray(pdfs) || pdfs.length > 100 || !globalThis.crypto?.subtle) throw new Error('Invalid PDF list');
  const seen = new Set(), records = []; let total = 0;
  for (const pdf of pdfs) {
    if (!pdf || typeof pdf.subjectId !== 'string' || !pdf.subjectId || pdf.subjectId.length > 200 || typeof pdf.name !== 'string' || !pdf.name || pdf.name.length > 255 || typeof pdf.createdAt !== 'string' || pdf.createdAt.length > 100 || typeof pdf.id !== 'string' || seen.has(pdf.id)) throw new Error('Invalid PDF metadata');
    const bytes = decodeBackupBytes(pdf.data); total += bytes.length; if (total > 50 * 1024 * 1024) throw new Error('Backup too large');
    const digest = await crypto.subtle.digest('SHA-256',bytes); const hash = Array.from(new Uint8Array(digest), value=>value.toString(16).padStart(2,'0')).join('');
    if (pdf.id !== `${pdf.subjectId}:${hash}`) throw new Error('PDF hash mismatch');
    seen.add(pdf.id); records.push({id:pdf.id,subjectId:pdf.subjectId,name:pdf.name,createdAt:pdf.createdAt,bytes:bytes.buffer});
  }
  return records;
}
async function mergeBackupPdfs(records) {
  const db = await openPdfStore();
  try { await new Promise((resolve,reject)=>{
    const tx=db.transaction('pdfs','readwrite'), store=tx.objectStore('pdfs'), keys=store.getAllKeys();
    keys.onsuccess=()=>{ const existing = new Set(keys.result); records.forEach(record=>{ if (!existing.has(record.id)) store.add(record); }); };
    tx.oncomplete=()=>resolve(); tx.onerror=()=>reject(new Error('PDF restore failed')); tx.onabort=()=>reject(new Error('PDF restore aborted'));
  }); } finally { db.close(); }
}
$('#backup-create')?.addEventListener('click', async () => {
  const button = $('#backup-create'); button.disabled = true;
  try {
    const data = {}; backupKeys.forEach(key => { const raw = localStorage.getItem(key); if (raw !== null) { const value = JSON.parse(raw); if (!isBackupValueValid(key,value)) throw new Error('Invalid saved data'); data[key] = value; } });
    const records = await pdfStoreOperation('readonly',store=>store.getAll());
    let size=0; const pdfs = records.map(record=>{ size += record.bytes.byteLength; if (size > 50 * 1024 * 1024 || records.length > 100) throw new Error('PDFs too large'); return {id:record.id,subjectId:record.subjectId,name:record.name,createdAt:record.createdAt,data:encodeBackupBytes(record.bytes)}; });
    const output = JSON.stringify({format:'super-fortnight-backup',version:2,data,pdfs});
    $('#backup-data').value = output; $('#backup-data').focus(); $('#backup-data').select();
    $('#backup-status').textContent = `Backup created with ${pdfs.length} original PDF(s). Copy it to a private, safe place. Never post it publicly.`;
  } catch { $('#backup-status').textContent = 'Could not create a complete backup, including PDFs. Check storage and the 50 MB PDF limit. Your data was not changed.'; }
  finally { button.disabled = false; }
});
$('#backup-restore')?.addEventListener('click', async () => {
  const field = $('#backup-data'); let backup, records = []; const button = $('#backup-restore');
  try { if (field.value.length > 80 * 1024 * 1024) throw new Error('too large'); backup = JSON.parse(field.value); if (!backup || backup.format !== 'super-fortnight-backup' || ![1,2].includes(backup.version) || !backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) throw new Error('invalid'); const keys = Object.keys(backup.data); if ((!keys.length && backup.version === 1) || keys.some(key => !backupKeys.includes(key) || !isBackupValueValid(key,backup.data[key]))) throw new Error('invalid data'); if (backup.version === 2) records = await validateBackupPdfs(backup.pdfs); }
  catch { $('#backup-status').textContent = 'That backup is invalid or unsupported. Nothing was changed.'; return; }
  if (!window.confirm('Restore this backup? It replaces existing study data and merges original PDFs.')) return;
  const old = new Map(); button.disabled = true;
  try {
    backupKeys.forEach(key => old.set(key,localStorage.getItem(key)));
    backupKeys.forEach(key => { if (Object.prototype.hasOwnProperty.call(backup.data,key)) localStorage.setItem(key,JSON.stringify(backup.data[key])); else if (key !== 'sf-subject-items') localStorage.removeItem(key); });
    if (backup.version === 2) await mergeBackupPdfs(records);
    window.location.reload();
  } catch {
    old.forEach((value,key) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key,value); } catch {} });
    $('#backup-status').textContent = 'Restore failed. The app tried to keep your previous data.';
  } finally { button.disabled = false; }
});

// Public project URL and publishable key identify the project, not a provider secret.
// Gemini credentials and owner authorization remain on the server.
const WEB_AUTH_URL = 'https://ycpaaekrspagpjdtjlir.supabase.co';
const WEB_PUBLIC_KEY = 'sb_publishable_HwrNNu8gjoPhMV2qpePipg_xT5AqS8d';
const WEB_REDIRECT = 'https://adityapandit-bit.github.io/super-fortnight/';
let webAccessToken = null, webSessionGeneration = 0;
function base64Url(bytes) { return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
async function beginWebSignIn() {
  if (location.origin !== 'https://adityapandit-bit.github.io' || location.pathname !== '/super-fortnight/' || !globalThis.crypto?.subtle) { $('#account-status').textContent = 'Web sign-in is available only on the published HTTPS site.'; return; }
  try {
    const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    sessionStorage.setItem('sf-oauth-verifier',verifier);
    const url = new URL(WEB_AUTH_URL + '/auth/v1/authorize');
    url.search = new URLSearchParams({provider:'google',redirect_to:WEB_REDIRECT,code_challenge:challenge,code_challenge_method:'s256'}).toString();
    location.assign(url.href);
  } catch { $('#account-status').textContent = 'Could not start sign-in. Allow browser session storage and try again.'; }
}
async function completeWebSignIn() {
  if (location.origin !== 'https://adityapandit-bit.github.io' || location.pathname !== '/super-fortnight/') return;
  const params = new URLSearchParams(location.search), code = params.get('code');
  if (!code && !params.has('error')) return;
  history.replaceState(null,'',location.pathname + '#profile'); window.dispatchEvent(new HashChangeEvent('hashchange'));
  let verifier; try { verifier = sessionStorage.getItem('sf-oauth-verifier'); sessionStorage.removeItem('sf-oauth-verifier'); } catch {}
  if (!code || !verifier) { $('#account-status').textContent = 'Sign-in was cancelled or expired. Try again.'; return; }
  const generation = ++webSessionGeneration;
  try {
    const response = await fetch(WEB_AUTH_URL + '/auth/v1/token?grant_type=pkce',{method:'POST',headers:{'Content-Type':'application/json','apikey':WEB_PUBLIC_KEY},body:JSON.stringify({auth_code:code,code_verifier:verifier})});
    const data = await response.json();
    if (!response.ok || typeof data.access_token !== 'string' || !data.access_token) throw new Error('Sign-in failed');
    if (generation !== webSessionGeneration) return;
    webAccessToken = data.access_token; $('#account-status').textContent = 'Google account connected for this browser session. AI is restricted to the app owner.';
  } catch { if (generation === webSessionGeneration) $('#account-status').textContent = 'Could not complete Google sign-in. Please try again.'; }
}
$('#account-connect')?.addEventListener('click', () => {
  if (window.StudyUpdater && typeof window.StudyUpdater.signInToSupabase === 'function') {
    $('#account-status').textContent = 'Choose your Google account to continue.';
    window.StudyUpdater.signInToSupabase();
  } else if (window.StudyUpdater) $('#account-status').textContent = 'Google sign-in needs a newer Android app build.';
  else beginWebSignIn();
});
$('#account-signout')?.addEventListener('click', () => {
  if (window.StudyUpdater && typeof window.StudyUpdater.signOutStudyAi === 'function') {
    window.StudyUpdater.signOutStudyAi(); $('#account-status').textContent = 'Signed out on this device.';
  } else if (window.StudyUpdater) $('#account-status').textContent = 'Google sign-in requires a newer Android app build.';
  else {
    const token = webAccessToken; webAccessToken = null; webSessionGeneration++;
    try { sessionStorage.removeItem('sf-oauth-verifier'); } catch {}
    $('#account-status').textContent = 'Signed out on this browser.';
    if (token) fetch(WEB_AUTH_URL+'/auth/v1/logout',{method:'POST',headers:{apikey:WEB_PUBLIC_KEY,authorization:`Bearer ${token}`}}).catch(()=>{});
  }
});
completeWebSignIn();
function canRequestStudyAi() { return typeof window.StudyUpdater?.requestStudyAi === 'function' || (!window.StudyUpdater && !!webAccessToken); }
function requestStudyAi(action,text) {
  if (typeof window.StudyUpdater?.requestStudyAi === 'function') { window.StudyUpdater.requestStudyAi(action,text); return; }
  const token = webAccessToken, generation = webSessionGeneration, controller = new AbortController(), timer = setTimeout(()=>controller.abort(),50000);
  fetch(WEB_AUTH_URL+'/functions/v1/study-ai',{method:'POST',headers:{'Content-Type':'application/json',apikey:WEB_PUBLIC_KEY,authorization:`Bearer ${token}`},body:JSON.stringify({action,text}),signal:controller.signal})
    .then(async response=>{ const body = await response.json().catch(()=>({})); if (!response.ok || typeof body.result !== 'string' || !body.result) throw new Error(response.status === 401 ? 'Sign-in expired. Connect again.' : response.status === 403 ? 'This account is not authorized for private AI.' : response.status === 429 ? 'Daily AI limit reached. Try again tomorrow.' : 'AI is unavailable. Please try again.'); return body.result; })
    .then(result=>({ok:true,text:result})).catch(error=>({ok:false,text:error.name === 'AbortError' ? 'AI request timed out. Try again.' : error.message || 'AI request failed.'}))
    .then(detail=>{ if (generation !== webSessionGeneration) detail = {ok:false,text:'Signed out; request discarded.'}; window.dispatchEvent(new CustomEvent('study-ai-result',{detail})); }).finally(()=>clearTimeout(timer));
}
let activeAiAction = '', pendingAiRequest = null;
$('#ai-form')?.addEventListener('submit', event => {
  event.preventDefault();
  const text = $('#ai-input').value.trim();
  if (!text || !$('#ai-consent').checked) return;
  if (new TextEncoder().encode(text).length > 20000) { $('#ai-status').textContent = 'Text is too large. Please shorten it.'; return; }
  if (!canRequestStudyAi()) { $('#ai-status').textContent = 'Connect your Google account in Settings to use AI.'; return; }
  if (pendingAiRequest) { $('#ai-status').textContent = 'An AI request is already running.'; return; }
  activeAiAction = $('#ai-action').value; pendingAiRequest = {kind:'general'};
  $('#ai-quiz').replaceChildren(); $('#ai-cards-review').replaceChildren(); $('#ai-status').textContent = 'Generating…'; $('#ai-submit').disabled = true;
  requestStudyAi(activeAiAction, text);
});
// Model output is untrusted. Only use textContent and form controls, never HTML.
function parseAiList(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed : null;
  } catch { return null; }
}
function readableAiValue(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  return '';
}
function optionText(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const label = readableAiValue(value.label || value.key || value.id);
    const text = readableAiValue(value.text || value.value || value.option);
    return text ? (label ? `${label}. ${text}` : text) : '';
  }
  return readableAiValue(value);
}
function normalizeQuizOption(value) { return value.trim().replace(/^[A-Za-z][.)\]:-]\s*/, '').toLocaleLowerCase().replace(/\s+/g, ' '); }
function aiQuizItems(text) {
  const list = parseAiList(text);
  if (!list || !list.length || list.length > 30) return null;
  const items = list.map(item => ({
    question: readableAiValue(item?.question),
    options: Array.isArray(item?.options) ? item.options.map(optionText) : [],
    answer: readableAiValue(item?.answer), explanation: readableAiValue(item?.explanation)
  }));
  return items.every(item => item.question && item.answer && item.options.length >= 2 && item.options.length <= 10 && item.options.every(Boolean)) ? items : null;
}
function aiCardItems(text) {
  const list = parseAiList(text);
  if (!list || !list.length || list.length > 100) return null;
  const cards = list.map(item => ({question: readableAiValue(item?.question), answer: readableAiValue(item?.answer)}));
  return cards.every(card => card.question && card.answer && card.question.length <= 180 && card.answer.length <= 1000) ? cards : null;
}
function showAiCards(cards) {
  const container = $('#ai-cards-review'); container.replaceChildren();
  const title = document.createElement('h3'); title.textContent = 'Review and edit your cards'; container.append(title);
  const fields = cards.map((card, index) => {
    const form = document.createElement('div'); form.className = 'ai-card-review toolkit-form toolkit-item';
    const questionLabel = document.createElement('label'); questionLabel.textContent = `Card ${index + 1} question`;
    const question = document.createElement('textarea'); question.value = card.question; question.maxLength = 180; question.setAttribute('aria-label', `Card ${index + 1} question`);
    const answerLabel = document.createElement('label'); answerLabel.textContent = 'Answer';
    const answer = document.createElement('textarea'); answer.value = card.answer; answer.maxLength = 1000; answer.setAttribute('aria-label', `Card ${index + 1} answer`);
    form.append(questionLabel, question, answerLabel, answer); container.append(form); return {question, answer};
  });
  const save = document.createElement('button'); save.type = 'button'; save.className = 'dark-button'; save.textContent = 'Save cards to Flashcards ↗';
  const status = document.createElement('p'); status.className = 'journey-note'; status.setAttribute('aria-live', 'polite');
  save.addEventListener('click', () => {
    const values = fields.map(field => ({question:field.question.value.trim(), answer:field.answer.value.trim()}));
    if (values.some(card => !card.question || !card.answer || card.question.length > 180 || card.answer.length > 1000)) { status.textContent = 'Please enter a question and answer for every card within the length limits.'; return; }
    const additions = values.map((card, index) => ({id:`ai-${Date.now()}-${index}-${Math.random()}`, ...card, explanation:''}));
    const updated = [...flashcards, ...additions];
    try { localStorage.setItem('sf-flashcards', JSON.stringify(updated)); }
    catch { status.textContent = 'Could not save cards on this device. Please try again.'; return; }
    flashcards = updated; renderCards(); renderPractice(); save.disabled = true;
    status.textContent = `${additions.length} ${additions.length === 1 ? 'card saved' : 'cards saved'} on this device. Open Flashcards to practise.`;
    const link = document.createElement('a'); link.href = '#flashcards'; link.className = 'toolkit-link'; link.textContent = 'Open Flashcards ↗'; container.append(link);
  });
  container.append(save, status);
}
function showAiQuiz(items) {
  const container = $('#ai-quiz'); container.replaceChildren();
  items.forEach((item, index) => {
    const group = document.createElement('fieldset'); group.className = 'ai-question';
    const title = document.createElement('legend'); title.textContent = `${index + 1}. ${item.question}`; group.append(title);
    item.options.forEach((option, optionIndex) => {
      const label = document.createElement('label'); label.className = 'ai-option';
      const radio = document.createElement('input'); radio.type = 'radio'; radio.name = `ai-question-${index}`; radio.value = String(optionIndex);
      const text = document.createElement('span'); text.textContent = option; label.append(radio, text); group.append(label);
    });
    const check = document.createElement('button'); check.type = 'button'; check.className = 'dark-button'; check.textContent = 'Check answer';
    const feedback = document.createElement('p'); feedback.className = 'journey-note'; feedback.setAttribute('aria-live', 'polite');
    check.addEventListener('click', () => {
      const selected = group.querySelector('input:checked');
      if (!selected) { feedback.textContent = 'Choose an answer first.'; return; }
      const choice = item.options[Number(selected.value)];
      const answer = item.answer.trim(); const letter = /^([A-Za-z])(?:[.)\]:-]\s*|$)/.exec(answer);
      const exact = choice.toLocaleLowerCase() === answer.toLocaleLowerCase();
      const textMatch = normalizeQuizOption(choice) === normalizeQuizOption(answer);
      const indexMatch = letter && letter[1].toUpperCase().charCodeAt(0) - 65 === Number(selected.value);
      feedback.textContent = `${exact || textMatch || indexMatch ? 'Correct! ✦' : 'Check the answer below.'} Answer: ${answer}${item.explanation ? ` — ${item.explanation}` : ''}`;
    });
    group.append(check, feedback); container.append(group);
  });
}
window.addEventListener('study-ai-result', event => {
  const request = pendingAiRequest; pendingAiRequest = null;
  if (request?.kind === 'pdf') { handlePdfAiResult(request, event.detail); return; }
  $('#ai-submit').disabled = false;
  if (event.detail && event.detail.ok && typeof event.detail.text === 'string') {
    const raw = event.detail.text; let result = raw;
    $('#ai-result-details').open = activeAiAction !== 'quiz';
    if (activeAiAction === 'quiz') {
      const quiz = aiQuizItems(raw);
      if (quiz) {
        showAiQuiz(quiz);
        result = quiz.map((q, i) => `${i + 1}. ${q.question}\n${q.options.join('\n')}\nAnswer: ${q.answer}${q.explanation ? `\nExplanation: ${q.explanation}` : ''}`).join('\n\n');
      } else { $('#ai-result-details').open = true; $('#ai-status').textContent = 'Could not format this quiz. The original result is shown below; please try again.'; $('#ai-output').value = raw; return; }
    } else if (activeAiAction === 'flashcards') {
      const cards = aiCardItems(raw);
      if (cards) { showAiCards(cards); result = cards.map((card, i) => `Card ${i + 1}\nQuestion: ${card.question}\nAnswer: ${card.answer}`).join('\n\n'); }
      else { $('#ai-output').value = raw; $('#ai-status').textContent = 'Could not prepare these cards for saving. The original result is below; try again.'; return; }
    }
    $('#ai-output').value = result; $('#ai-status').textContent = 'Done. Review the result for mistakes.';
  } else $('#ai-status').textContent = event.detail?.text || 'AI request failed.';
});

// Offline PDF import preview. No PDF content or API credentials are uploaded here.
const pdfUi = {doc:null, bytes:null, name:'', savedId:null, subjectId:null, page:1, loadToken:0, renderTask:null, cancelled:false, extracting:false, extractedPages:[]};
const PDF_SIZE_LIMIT = 10 * 1024 * 1024, PDF_PAGE_LIMIT = 50;
function pdfStatus(message) { const status = window.document?.querySelector('#pdf-status'); if (status) status.textContent = message; }
function openPdfStore() {
  return new Promise((resolve,reject) => {
    if (!window.indexedDB) { reject(new Error('Offline storage is unavailable.')); return; }
    const request = indexedDB.open('super-fortnight-pdfs',1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('pdfs')) request.result.createObjectStore('pdfs',{keyPath:'id'}); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Could not open offline PDF storage.'));
    request.onblocked = () => reject(new Error('PDF storage is blocked by another open app tab.'));
  });
}
async function pdfStoreOperation(mode, action) {
  const db = await openPdfStore();
  try { return await new Promise((resolve,reject) => {
    let result; const tx = db.transaction('pdfs',mode); const request = action(tx.objectStore('pdfs'));
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => reject(new Error('PDF storage operation failed.'));
    tx.oncomplete = () => resolve(result); tx.onerror = () => reject(new Error('PDF storage operation failed.')); tx.onabort = () => reject(new Error('PDF storage operation was cancelled.'));
  }); } finally { db.close(); }
}
async function refreshSubjectPdfs() {
  if (!selectedSubjectId) return;
  const subjectId = selectedSubjectId, select = $('#pdf-saved'); select.replaceChildren(new Option('Choose a saved PDF',''));
  try {
    const records = await pdfStoreOperation('readonly', store => store.getAll());
    if (subjectId !== selectedSubjectId) return;
    records.filter(record => record.subjectId === subjectId).sort((a,b) => a.name.localeCompare(b.name)).forEach(record => select.add(new Option(record.name, record.id)));
    if (pdfUi.savedId && pdfUi.subjectId === subjectId) select.value = pdfUi.savedId;
  } catch { pdfStatus('Offline PDF storage is unavailable on this device.'); }
}
function clearPdfPreview() {
  pdfUi.loadToken++; pdfUi.cancelled = true;
  if (pdfUi.renderTask) { pdfUi.renderTask.cancel(); pdfUi.renderTask = null; }
  if (pdfUi.doc) { pdfUi.doc.destroy().catch(() => {}); pdfUi.doc = null; }
  pdfUi.bytes = null; pdfUi.savedId = null; pdfUi.subjectId = null; pdfUi.name = '';
  $('#pdf-search-results').replaceChildren(); $('#pdf-search-status').textContent = '';
  $('#pdf-ai-review').replaceChildren(); $('#pdf-ai-save').hidden = true; $('#pdf-ai-status').textContent = ''; pdfAiDraft = []; pdfAiContext = null;
  $('#pdf-viewer').hidden = true; $('#pdf-save').disabled = true; $('#pdf-delete').disabled = true; $('#pdf-save-note').disabled = true; $('#pdf-text').value = ''; pdfUi.extractedPages = [];
}
async function loadSubjectPdf(bytes, name, savedId) {
  clearPdfPreview(); const token = pdfUi.loadToken, subjectId = selectedSubjectId;
  if (!subjectId) { pdfStatus('Choose a subject first.'); return; }
  if (!(bytes instanceof ArrayBuffer) || bytes.byteLength < 5 || bytes.byteLength > PDF_SIZE_LIMIT) { pdfStatus('Choose a PDF smaller than 10 MB.'); return; }
  const prefix = new TextDecoder('ascii').decode(new Uint8Array(bytes,0,Math.min(1024,bytes.byteLength)));
  if (!prefix.includes('%PDF-')) { pdfStatus('This file does not appear to be a valid PDF.'); return; }
  pdfStatus('Opening PDF…');
  try {
    const pdfjs = await import('./assets/pdfjs/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./assets/pdfjs/pdf.worker.min.mjs', document.baseURI).href;
    const doc = await pdfjs.getDocument({data:new Uint8Array(bytes.slice(0)),isEvalSupported:false,disableFontFace:true,useSystemFonts:false}).promise;
    if (token !== pdfUi.loadToken || subjectId !== selectedSubjectId) { await doc.destroy(); return; }
    pdfUi.doc = doc; pdfUi.bytes = bytes; pdfUi.name = name; pdfUi.savedId = savedId; pdfUi.subjectId = subjectId; pdfUi.page = 1;
    $('#pdf-viewer').hidden = false; $('#pdf-save').disabled = !!savedId; $('#pdf-delete').disabled = !savedId; $('#pdf-range').value = '';
    pdfStatus(`${name} opened (${doc.numPages} pages). ${savedId ? 'Available offline on this device.' : 'Save the original to keep it offline.'}`);
    await renderPdfPage();
  } catch (error) {
    if (token === pdfUi.loadToken) pdfStatus(error?.name === 'PasswordException' ? 'Password-protected PDFs are not supported yet.' : 'Could not open this PDF. Check the file or update the Android app.');
  }
}
async function renderPdfPage() {
  if (!pdfUi.doc) return;
  const doc = pdfUi.doc, pageNumber = pdfUi.page, token = pdfUi.loadToken;
  if (pdfUi.renderTask) pdfUi.renderTask.cancel();
  $('#pdf-page-label').textContent = `Page ${pageNumber} of ${doc.numPages}`;
  $('#pdf-prev').disabled = pageNumber <= 1; $('#pdf-next').disabled = pageNumber >= doc.numPages;
  try {
    const page = await doc.getPage(pageNumber); if (token !== pdfUi.loadToken || pageNumber !== pdfUi.page) return;
    const raw = page.getViewport({scale:1}); const viewport = page.getViewport({scale:Math.min(1.25,900 / raw.width)});
    const canvas = $('#pdf-canvas'); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    const task = page.render({canvasContext:canvas.getContext('2d'),viewport}); pdfUi.renderTask = task; await task.promise;
    if (pdfUi.renderTask === task) pdfUi.renderTask = null;
  } catch (error) { if (error?.name !== 'RenderingCancelledException' && token === pdfUi.loadToken) pdfStatus('Could not render this page. You can still try extracting its text.'); }
}
function parsePdfPages(value, count) {
  const result = new Set(); const parts = value.trim() ? value.split(',') : [`1-${count}`];
  for (const part of parts) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part); if (!match) throw new Error('Use page numbers like 1-3, 5.');
    const start = Number(match[1]), end = Number(match[2] || match[1]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end > count || end < start) throw new Error(`Choose pages between 1 and ${count}.`);
    if (end - start + 1 > PDF_PAGE_LIMIT) throw new Error('Select at most 50 pages at a time.');
    for (let number = start; number <= end; number++) { result.add(number); if (result.size > PDF_PAGE_LIMIT) throw new Error('Select at most 50 pages at a time.'); }
  }
  return [...result].sort((a,b) => a-b);
}
$('#pdf-file')?.addEventListener('change', async event => {
  const file = event.target.files?.[0]; if (!file) { pdfStatus('No PDF selected.'); return; }
  if (file.size > PDF_SIZE_LIMIT) { pdfStatus('PDF is too large. Choose a file up to 10 MB.'); event.target.value = ''; return; }
  try { await loadSubjectPdf(await file.arrayBuffer(),file.name,null); } catch { pdfStatus('Could not read the selected file.'); }
  event.target.value = '';
});
$('#pdf-saved')?.addEventListener('change', async event => {
  const id = event.target.value; if (!id) return;
  try { const record = await pdfStoreOperation('readonly',store => store.get(id)); if (!record || record.subjectId !== selectedSubjectId) throw new Error('Missing'); await loadSubjectPdf(record.bytes,record.name,record.id); }
  catch { pdfStatus('Could not reopen this saved PDF.'); }
});
$('#pdf-save')?.addEventListener('click', async () => {
  if (!pdfUi.bytes || !pdfUi.subjectId || pdfUi.savedId) return;
  const subjectId = pdfUi.subjectId, token = pdfUi.loadToken; $('#pdf-save').disabled = true;
  try {
    if (!globalThis.crypto?.subtle) throw new Error('Secure hashing is unavailable on this device.');
    const digest = await crypto.subtle.digest('SHA-256',pdfUi.bytes);
    const hash = Array.from(new Uint8Array(digest),value => value.toString(16).padStart(2,'0')).join('');
    const id = `${subjectId}:${hash}`; const bytes = pdfUi.bytes, name = pdfUi.name;
    if (token !== pdfUi.loadToken || subjectId !== selectedSubjectId) return;
    const existing = await pdfStoreOperation('readonly',store => store.get(id));
    if (token !== pdfUi.loadToken || subjectId !== selectedSubjectId) return;
    if (existing) { pdfUi.savedId = id; $('#pdf-delete').disabled = false; pdfStatus('This PDF is already saved in this subject.'); }
    else {
      await pdfStoreOperation('readwrite',store => store.add({id,subjectId,name,bytes,createdAt:new Date().toISOString()}));
      if (token !== pdfUi.loadToken || subjectId !== selectedSubjectId) return;
      pdfUi.savedId = id; $('#pdf-delete').disabled = false; pdfStatus('Original PDF saved offline on this device.');
    }
    $('#pdf-save-note').disabled = !pdfUi.extractedPages.length || !$('#pdf-text').value.trim();
    await refreshSubjectPdfs();
  } catch { if (token === pdfUi.loadToken) { pdfStatus('Could not save the PDF. Device storage may be full or unavailable.'); $('#pdf-save').disabled = false; } }
});
$('#pdf-delete')?.addEventListener('click', async () => {
  const id = pdfUi.savedId, subjectId = pdfUi.subjectId, token = pdfUi.loadToken;
  if (!id || subjectId !== selectedSubjectId || !window.confirm('Delete this saved original PDF from this device?')) return;
  try { await pdfStoreOperation('readwrite',store => store.delete(id)); if (token !== pdfUi.loadToken) return; pdfUi.savedId = null; $('#pdf-save').disabled = false; $('#pdf-delete').disabled = true; await refreshSubjectPdfs(); pdfStatus('Saved PDF deleted. You can save the open copy again.'); }
  catch { pdfStatus('Could not delete the saved PDF.'); }
});
$('#pdf-prev')?.addEventListener('click', () => { if (pdfUi.doc && pdfUi.page > 1) { pdfUi.page--; renderPdfPage(); } });
$('#pdf-next')?.addEventListener('click', () => { if (pdfUi.doc && pdfUi.page < pdfUi.doc.numPages) { pdfUi.page++; renderPdfPage(); } });
$('#pdf-cancel')?.addEventListener('click', () => { pdfUi.cancelled = true; pdfStatus('Cancelling after the current page…'); });
let tesseractLibrary;
function loadLocalOcr() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseractLibrary) tesseractLibrary = new Promise((resolve,reject) => {
    const script = document.createElement('script'); script.src = './assets/ocr/tesseract.min.js';
    script.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error('OCR library unavailable'));
    script.onerror = () => reject(new Error('OCR library unavailable')); document.head.append(script);
  }).catch(error => { tesseractLibrary = null; throw error; });
  return tesseractLibrary;
}
async function createLocalOcr() {
  const tesseract = await loadLocalOcr(), root = new URL('./assets/ocr/',document.baseURI).href;
  return tesseract.createWorker('eng', 1, {workerPath:root+'worker.min.js',corePath:root+'tesseract-core-lstm.wasm.js',langPath:root,workerBlobURL:false,cacheMethod:'none',gzip:true});
}
async function recognizePdfPage(page,worker) {
  const raw = page.getViewport({scale:1}); const scale = Math.min(2, 3000 / Math.max(raw.width,raw.height));
  const viewport = page.getViewport({scale}); const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
  try { await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise; return (await worker.recognize(canvas)).data; }
  finally { canvas.width = 0; canvas.height = 0; }
}
$('#pdf-search-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  const query = $('#pdf-search-query').value.trim().toLocaleLowerCase(), doc = pdfUi.doc, token = pdfUi.loadToken;
  if (!query || !doc || pdfUi.extracting) return;
  const results = $('#pdf-search-results'), status = $('#pdf-search-status'); results.replaceChildren();
  const useOcr = $('#pdf-search-ocr').checked; let pages;
  try { const range = $('#pdf-search-range').value.trim(); pages = range ? parsePdfPages(range,doc.numPages) : Array.from({length:doc.numPages},(_,index)=>index+1); if (useOcr && pages.length > 10) throw new Error('For OCR search, choose a range of at most 10 pages.'); } catch (error) { status.textContent = error.message; return; }
  let worker, matches = 0, unsearchable = 0; pdfUi.extracting = true; pdfUi.cancelled = false;
  $('#pdf-cancel').disabled = false; $('#pdf-extract').disabled = true;
  try {
    for (const pageNumber of pages) {
      if (pdfUi.cancelled || token !== pdfUi.loadToken) break;
      status.textContent = `Searching page ${pageNumber}…`;
      const page = await doc.getPage(pageNumber), content = await page.getTextContent();
      let text = content.items.map(item => typeof item.str === 'string' ? item.str + ' ' : '').join('').trim();
      if (text.length < 30 && useOcr) { if (!worker) worker = await createLocalOcr(); if (pdfUi.cancelled || token !== pdfUi.loadToken) break; text = (await recognizePdfPage(page,worker)).text || ''; }
      else if (text.length < 30) unsearchable++;
      if (pdfUi.cancelled || token !== pdfUi.loadToken) break;
      const index = text.toLocaleLowerCase().indexOf(query);
      if (index >= 0) {
        matches++; const row = document.createElement('div'); row.className = 'toolkit-item';
        const snippet = document.createElement('p'); snippet.textContent = `Page ${pageNumber}: …${text.slice(Math.max(0,index-60), index+query.length+100)}…`;
        const open = document.createElement('button'); open.type = 'button'; open.textContent = `Open page ${pageNumber}`;
        open.addEventListener('click', () => { if (pdfUi.doc === doc && token === pdfUi.loadToken) { pdfUi.page = pageNumber; renderPdfPage(); } });
        row.append(snippet,open); results.append(row);
      }
    }
    if (token === pdfUi.loadToken) status.textContent = pdfUi.cancelled ? 'Search cancelled; partial results shown.' : `${matches} page(s) matched.${unsearchable ? ` ${unsearchable} page(s) had little selectable text; enable OCR to search scans.` : ''}`;
  } catch { if (token === pdfUi.loadToken) status.textContent = 'PDF search failed. Try again.'; }
  finally { if (worker) await worker.terminate().catch(() => {}); pdfUi.extracting = false; $('#pdf-cancel').disabled = true; $('#pdf-extract').disabled = false; }
});
$('#pdf-extract')?.addEventListener('click', async () => {
  if (!pdfUi.doc || pdfUi.extracting) return;
  let pages; try { pages = parsePdfPages($('#pdf-range').value,pdfUi.doc.numPages); } catch (error) { pdfStatus(error.message); return; }
  const useOcr = $('#pdf-use-ocr').checked;
  if (useOcr && pages.length > 10) { pdfStatus('Choose at most 10 pages when English OCR is enabled.'); return; }
  const doc = pdfUi.doc, token = pdfUi.loadToken; pdfUi.extracting = true; pdfUi.cancelled = false;
  $('#pdf-extract').disabled = true; $('#pdf-cancel').disabled = false; $('#pdf-text').value = ''; $('#pdf-save-note').disabled = true; pdfUi.extractedPages = []; let worker;
  try {
    const output = [], completedPages = []; let poor = 0, recognized = 0;
    for (const number of pages) {
      if (pdfUi.cancelled || token !== pdfUi.loadToken) break;
      pdfStatus(`Extracting page ${number}…`);
      const page = await doc.getPage(number), content = await page.getTextContent();
      if (pdfUi.cancelled || token !== pdfUi.loadToken) break;
      let text = content.items.map(item => typeof item.str === 'string' ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
      let source = '';
      if (text.length < 30 && useOcr) {
        pdfStatus(`Running English OCR on page ${number}…`);
        if (!worker) worker = await createLocalOcr();
        if (pdfUi.cancelled || token !== pdfUi.loadToken) break;
        const result = await recognizePdfPage(page,worker); text = (result.text || '').trim(); recognized++;
        source = '[English OCR — verify against the original]\n';
        if (text.length < 30 || !Number.isFinite(result.confidence) || result.confidence < 65) poor++;
      } else if (text.length < 30) poor++;
      if (pdfUi.cancelled || token !== pdfUi.loadToken) break;
      output.push(`--- Page ${number} ---\n${source}${text || '[No text found]'}`); completedPages.push(number);
    }
    if (token !== pdfUi.loadToken) return;
    $('#pdf-text').value = output.join('\n\n'); pdfUi.extractedPages = completedPages;
    $('#pdf-save-note').disabled = !pdfUi.savedId || !completedPages.length;
    pdfStatus(pdfUi.cancelled ? 'Extraction cancelled. Partial text is shown.' : poor ? `Extracted ${output.length} pages. ${poor} page(s) have poor or missing text; review the original.` : `Extracted ${output.length} pages${recognized ? ` (${recognized} using OCR)` : ''}. Review the text for accuracy.`);
  } catch { if (token === pdfUi.loadToken) pdfStatus(useOcr ? 'Extraction or OCR failed. Check the app update and try a smaller page range.' : 'Text extraction failed. Try a smaller page range or another PDF.'); }
  finally { if (worker) await worker.terminate().catch(() => {}); pdfUi.extracting = false; $('#pdf-extract').disabled = false; $('#pdf-cancel').disabled = true; }
});
// Drafts remain in memory until explicitly saved. PDF text is sent only after consent.
let pdfAiDraft = [], pdfAiContext = null;
function pdfAiStatus(message) { $('#pdf-ai-status').textContent = message; }
function requestPdfAi(replaceIndex = null) {
  if (pendingAiRequest) { pdfAiStatus('An AI request is already running.'); return; }
  if (!$('#pdf-ai-consent').checked) { pdfAiStatus('Please consent before sending text.'); return; }
  if (!canRequestStudyAi()) { pdfAiStatus('Connect your Google account in Settings to use AI.'); return; }
  if (!pdfUi.savedId || pdfUi.subjectId !== selectedSubjectId) { pdfAiStatus('Save the original PDF first.'); return; }
  const text = $('#pdf-text').value.trim(), type = replaceIndex === null ? $('#pdf-ai-type').value : pdfAiDraft[replaceIndex]?.action;
  if (!text || !pdfUi.extractedPages.length || !type) { pdfAiStatus('Extract PDF text first.'); return; }
  if (pdfUi.extractedPages.some(page => !text.includes(`--- Page ${page} ---`))) { pdfAiStatus('Keep the extracted page labels before generating.'); return; }
  if (replaceIndex !== null && (!pdfAiContext || pdfAiContext.pdfId !== pdfUi.savedId || pdfAiContext.source !== text)) { pdfAiStatus('The PDF or extracted text changed. Generate a new review instead.'); return; }
  if (replaceIndex === null && pdfAiDraft.length && !window.confirm('Replace the current unsaved review?')) return;
  const instruction = `Use only the following PDF text. Cite source pages as [Page N] for each ${type === 'summary' ? 'paragraph' : 'item'} using the page labels below. For each JSON item put citations in a string field named citation, for example [Page 1]. For quizzes provide at least two options, an answer, and an explanation. Do not use outside knowledge. ${replaceIndex !== null ? 'Return exactly one replacement item.' : ''}\n\n`;
  const payload = instruction + text;
  if (payload.length > 12000 || new TextEncoder().encode(payload).length > 20000) { pdfAiStatus('Extract fewer pages so the text is within the AI size limit.'); return; }
  const context = {pdfId:pdfUi.savedId, name:pdfUi.name, subjectId:selectedSubjectId, pages:[...pdfUi.extractedPages], source:text, token:pdfUi.loadToken};
  pendingAiRequest = {kind:'pdf',type,replaceIndex,context}; $('#pdf-ai-generate').disabled = true; $('#pdf-ai-review').querySelectorAll('button, textarea').forEach(el=>{el.disabled=true}); $('#pdf-ai-save').disabled=true; pdfAiStatus('Generating…');
  requestStudyAi(type,payload);
}
function citationPages(text, allowed) {
  const matches = [...text.matchAll(/\[Page\s+(\d+)\]/gi)].map(match => Number(match[1]));
  return matches.length && matches.every(page => allowed.includes(page)) ? [...new Set(matches)] : null;
}
function handlePdfAiResult(request, detail) {
  $('#pdf-ai-generate').disabled = false; $('#pdf-ai-review').querySelectorAll('button, textarea').forEach(el=>{el.disabled=false}); $('#pdf-ai-save').disabled=false;
  if (request.context.token !== pdfUi.loadToken || request.context.subjectId !== selectedSubjectId) return;
  if (!detail?.ok || typeof detail.text !== 'string') { pdfAiStatus(detail?.text || 'Generation failed. Try again.'); return; }
  const type = request.type; let drafts;
  if (type === 'summary') drafts = [{action:type,title:`PDF notes: ${request.context.name}`.slice(0,180),content:detail.text.trim()}];
  else {
    const values = parseAiList(detail.text);
    if (!values || !values.length || values.length > 30) { pdfAiStatus('AI returned an invalid list. Try again.'); return; }
    if (values.some(value => !readableAiValue(value?.question) || !readableAiValue(value?.answer) || (type === 'quiz' && (!Array.isArray(value?.options) || value.options.length < 2 || !readableAiValue(value?.explanation))))) { pdfAiStatus('AI returned incomplete items. Try again.'); return; }
    drafts = values.map(value => {
      const question = readableAiValue(value?.question), answer = readableAiValue(value?.answer), options = Array.isArray(value?.options) ? value.options.map(optionText).filter(Boolean) : [], explanation = readableAiValue(value?.explanation);
      const citation = readableAiValue(value?.citation || value?.source || value?.page);
      return {action:type,title:question,content:[...options,answer ? `Answer: ${answer}` : '',explanation ? `Explanation: ${explanation}` : '',citation].filter(Boolean).join('\n')};
    });
  }
  if (type === 'summary' && drafts[0].content.split(/\n\s*\n/).some(paragraph => !citationPages(paragraph,request.context.pages))) { pdfAiStatus('Every note paragraph needs a valid [Page N] citation. Try again.'); return; }
  if (request.replaceIndex !== null && drafts.length !== 1) { pdfAiStatus('Regeneration returned more than one item; original draft kept. Try again.'); return; }
  if (drafts.some(d => !d.title || d.title.length > 180 || !d.content || d.content.length > 12000 || !citationPages(d.title+' '+d.content,request.context.pages))) { pdfAiStatus('AI response was missing valid [Page N] citations or exceeded limits. Draft unchanged; try again.'); return; }
  if (request.replaceIndex === null) { const seen = new Set(); pdfAiDraft = drafts.filter(item=>{const key=(item.title+'\n'+item.content).toLocaleLowerCase().replace(/\s+/g,' ').trim(); if (seen.has(key)) return false; seen.add(key); return true;}); pdfAiContext = request.context; } else pdfAiDraft[request.replaceIndex] = drafts[0];
  renderPdfAiReview(); pdfAiStatus('Review every item and citation against the original before saving.');
}
function renderPdfAiReview() {
  const container = $('#pdf-ai-review'); container.replaceChildren();
  pdfAiDraft.forEach((item,index) => {
    const row = document.createElement('div'); row.className = 'toolkit-item toolkit-form';
    const titleLabel = document.createElement('label'); titleLabel.textContent = `Item ${index+1} title / question`;
    const title = document.createElement('textarea'); title.value = item.title; title.maxLength = 180; title.setAttribute('aria-label',`Item ${index+1} title or question`);
    const contentLabel = document.createElement('label'); contentLabel.textContent = 'Content / answer and citation';
    const content = document.createElement('textarea'); content.value = item.content; content.maxLength = 12000; content.setAttribute('aria-label',`Item ${index+1} content and citation`);
    title.addEventListener('input',()=>{item.title=title.value}); content.addEventListener('input',()=>{item.content=content.value});
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Delete draft'; remove.addEventListener('click',()=>{pdfAiDraft.splice(index,1); renderPdfAiReview();});
    const regenerate = document.createElement('button'); regenerate.type='button'; regenerate.textContent='Regenerate item'; regenerate.addEventListener('click',()=>requestPdfAi(index));
    row.append(titleLabel,title,contentLabel,content,remove,regenerate); container.append(row);
  });
  $('#pdf-ai-save').hidden = !pdfAiDraft.length;
}
$('#pdf-ai-generate')?.addEventListener('click',()=>requestPdfAi());
$('#pdf-ai-save')?.addEventListener('click',()=>{
  if (!pdfAiContext || pdfAiContext.pdfId !== pdfUi.savedId || pdfAiContext.subjectId !== selectedSubjectId || !pdfAiDraft.length) { pdfAiStatus('The source PDF changed. Generate again.'); return; }
  if (pdfAiDraft.some(item=>!item.title.trim() || item.title.length > 180 || !item.content.trim() || item.content.length > 12000 || !citationPages(item.title+' '+item.content,pdfAiContext.pages))) { pdfAiStatus('Each item needs a title, content and valid [Page N] citation.'); return; }
  if (!window.confirm(`Save ${pdfAiDraft.length} reviewed item(s) to this subject?`)) return;
  const now = new Date().toISOString(); const additions = pdfAiDraft.map((item,index)=>({id:`pdf-ai-${Date.now()}-${index}-${Math.random()}`,subjectId:selectedSubjectId,type:item.action === 'summary' ? 'note' : item.action === 'flashcards' ? 'flashcard' : 'quiz',title:item.title.trim(),content:item.content.trim(),tag:'pdf',favorite:false,createdAt:now,updatedAt:now,sourcePdfId:pdfAiContext.pdfId,sourcePdfName:pdfAiContext.name,sourcePages:citationPages(item.title+' '+item.content,pdfAiContext.pages)}));
  if (writeSubjectItems([...subjectItems,...additions])) { pdfAiDraft=[]; renderPdfAiReview(); pdfAiStatus('Reviewed items saved in subject Notes, Flashcards or Quizzes.'); renderSubjectWorkspace(); }
  else pdfAiStatus('Could not save. Existing data was not changed.');
});
$('#pdf-text')?.addEventListener('input', () => { $('#pdf-save-note').disabled = !pdfUi.savedId || !pdfUi.extractedPages.length || !$('#pdf-text').value.trim(); });
$('#pdf-save-note')?.addEventListener('click', () => {
  const content = $('#pdf-text').value.trim();
  if (!pdfUi.savedId || pdfUi.subjectId !== selectedSubjectId || !pdfUi.extractedPages.length || !content) { pdfStatus('Save the original PDF and extract text before saving a note.'); return; }
  if (content.length > 12000) { pdfStatus('The note is too long. Extract fewer pages or edit it to 12,000 characters.'); return; }
  if (!window.confirm('Save this reviewed text as a new subject note? Existing notes will not be overwritten.')) return;
  const now = new Date().toISOString();
  const item = {id:`pdf-note-${Date.now()}-${Math.random()}`,subjectId:selectedSubjectId,type:'note',title:`PDF notes: ${pdfUi.name}`.slice(0,180),content,tag:'pdf',favorite:false,createdAt:now,updatedAt:now,sourcePdfId:pdfUi.savedId,sourcePdfName:pdfUi.name,sourcePages:[...pdfUi.extractedPages]};
  if (writeSubjectItems([...subjectItems,item])) { $('#pdf-save-note').disabled = true; pdfStatus('Reviewed text saved as a new subject note. Page labels and the PDF name were kept.'); renderSubjectWorkspace(); }
});
if (window.StudyUpdater && typeof window.StudyUpdater.supportsPdfPicker !== 'function') $('#pdf-native-message').hidden = false;
window.addEventListener('hashchange', () => {
  if (location.hash === '#subject-workspace') { if (pdfUi.subjectId && pdfUi.subjectId !== selectedSubjectId) clearPdfPreview(); refreshSubjectPdfs(); }
});
if (location.hash === '#subject-workspace' && selectedSubjectId) refreshSubjectPdfs();
