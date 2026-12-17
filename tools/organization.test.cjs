const {test} = require('node:test');
const assert = require('node:assert/strict');
const {JSDOM, VirtualConsole} = require('jsdom');
const fs = require('node:fs');
const { IDBFactory } = require('fake-indexeddb');
const { webcrypto } = require('node:crypto');
const html = fs.readFileSync('index.html', 'utf8');
const script = fs.readFileSync('app.js', 'utf8');
function app(seed = {}) {
  const virtualConsole = new VirtualConsole();
  const errors = [];
  virtualConsole.on('jsdomError', e => { if (!e.message.includes('navigation')) errors.push(e); });
  const dom = new JSDOM(html, {url:'https://study.superfortnight.local/', runScripts:'outside-only', virtualConsole,
    beforeParse(w) { Object.defineProperty(w,'indexedDB',{value:new IDBFactory()}); Object.defineProperty(w.crypto,'subtle',{value:webcrypto.subtle}); w.scrollTo = () => {}; w.alert = () => {}; w.confirm = () => true; w.TextEncoder = TextEncoder;
      w.localStorage.setItem('sf-tour-complete','true'); w.localStorage.setItem('sf-update-seen','2026-12-15-private-backup');
      for (const [key,value] of Object.entries(seed)) w.localStorage.setItem(key,JSON.stringify(value)); }});
  const w = dom.window, d = w.document; w.eval(script + '\nwindow.__setPdfTestState = () => { pdfUi.savedId="pdf-id"; pdfUi.subjectId=selectedSubjectId; pdfUi.name="source.pdf"; pdfUi.extractedPages=[1]; pdfUi.loadToken=7; };');
  const q = selector => d.querySelector(selector);
  const click = selector => q(selector).click();
  const submit = selector => q(selector).dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  const change = selector => q(selector).dispatchEvent(new w.Event('change',{bubbles:true}));
  const page = id => { w.location.hash = `#${id}`; w.dispatchEvent(new w.HashChangeEvent('hashchange')); };
  return {dom,w,d,q,click,submit,change,page,errors};
}
test('navigation, old data and original workflows', () => {
  const a = app({'sf-notes':'Existing note'}), {w,q,click,submit,page,errors} = a;
  assert.equal(q('#page-title').textContent,'Home'); assert.equal(q('#notes-input').value,'Existing note');
  page('tasks'); q('#task-input').value='Revise biology'; submit('#task-form'); assert.equal(JSON.parse(w.localStorage.getItem('sf-tasks'))[0].text,'Revise biology');
  page('subjects'); q('#subject-input').value='Biology'; submit('#subject-form'); assert(JSON.parse(w.localStorage.getItem('sf-subjects')).some(s => s.name === 'Biology'));
  page('flashcards'); q('#card-question').value='Cell?'; q('#card-answer').value='A living unit'; submit('#card-form'); assert.equal(JSON.parse(w.localStorage.getItem('sf-flashcards'))[0].question,'Cell?');
  for (const id of ['exams','habits','wellness','sounds','study-ai','flashcards','practice','search','clips','challenges','mindmap','vocabulary','profile','subjects','tasks','focus','notes','progress']) { page(id); assert.equal(q('#'+id).hidden,false,id); }
  page('home'); click('#home-quick-add'); assert.equal(q('#quick-menu').hidden,false); w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true})); assert(q('#quick-menu').hidden);
  assert.equal(q('#notes-input').value,'Existing note'); assert.deepEqual(errors,[]); a.dom.window.close();
});
test('subject items, safe PDF links, search, and backup', async () => {
  const a=app({'sf-notes':'Original note'}),{w,q,click,submit,change,page,errors}=a;
  page('subjects'); click('.subject-open'); page('subject-workspace');
  q('#subject-item-title').value='Cell note'; q('#subject-item-content').value='Cell structure'; q('#subject-item-tag').value='biology'; submit('#subject-item-form');
  click('.subject-resource-actions button'); assert(JSON.parse(w.localStorage.getItem('sf-subject-items'))[0].favorite);
  click('.subject-resource-actions button:nth-child(2)'); q('#subject-item-title').value='Edited note'; submit('#subject-item-form'); assert(q('#subject-items').textContent.includes('Edited note'));
  click('[data-type=pdf]'); q('#subject-item-title').value='Book'; q('#subject-item-content').value='javascript:alert(1)'; submit('#subject-item-form'); assert.equal(JSON.parse(w.localStorage.getItem('sf-subject-items')).length,1);
  q('#subject-item-content').value='https://example.org/book.pdf'; submit('#subject-item-form'); assert.equal(q('#subject-items a').href,'https://example.org/book.pdf');
  click('[data-type=quiz]'); q('#subject-item-title').value='Question'; q('#subject-item-content').value='Answer'; submit('#subject-item-form'); assert(q('#subject-items details').textContent.includes('Answer'));
  click('[data-type=exam]'); q('#subject-item-title').value='Exam'; q('#subject-item-content').value='2026-99-99'; submit('#subject-item-form'); assert(q('#subject-item-status').textContent.includes('YYYY'));
  page('search'); q('#search-subject').value='default-0'; q('#search-tag').value='biology'; q('#search-favorites').value='favorites'; submit('#search-form'); assert(q('#search-results').textContent.includes('Edited note'));
  q('#search-from').value='2099-01-01'; change('#search-from'); assert(q('#search-results').textContent.includes('No matches'));
  page('profile'); click('#backup-create'); await new Promise(resolve=>setTimeout(resolve,300)); assert(q('#backup-data').value,q('#backup-status').textContent); const data=JSON.parse(q('#backup-data').value).data; assert.equal(data['sf-subject-items'].length,3); assert.equal(data['sf-notes'],'Original note'); assert.deepEqual(errors,[]); a.dom.window.close();
});
test('copy general flashcards without deleting originals and preserve subject items when restoring an older backup', () => {
  const a=app({'sf-flashcards':[{id:'old',question:'What?',answer:'This'}]}),{w,q,click,page}=a;
  page('subjects'); click('.subject-open'); page('subject-workspace'); click('[data-type=flashcard]'); click('#subject-copy-general');
  assert.equal(JSON.parse(w.localStorage.getItem('sf-flashcards')).length,1); assert.equal(JSON.parse(w.localStorage.getItem('sf-subject-items')).length,1);
  page('profile'); q('#backup-data').value=JSON.stringify({format:'super-fortnight-backup',version:1,data:{'sf-notes':'Old backup'}}); click('#backup-restore');
  assert.equal(JSON.parse(w.localStorage.getItem('sf-subject-items')).length,1); assert.equal(JSON.parse(w.localStorage.getItem('sf-notes')),'Old backup'); a.dom.window.close();
});
test('AI quiz remains interactive and output is treated as text', () => {
  const a=app(),{w,q,submit,page}=a;
  w.StudyUpdater={requestStudyAi(){}}; page('study-ai'); q('#ai-action').value='quiz'; q('#ai-input').value='Study text'; q('#ai-consent').checked=true; submit('#ai-form');
  const output=[{question:'<img src=x onerror=alert(1)>',options:['Blue','Green'],answer:'Blue'}];
  w.dispatchEvent(new w.CustomEvent('study-ai-result',{detail:{ok:true,text:JSON.stringify(output)}}));
  assert.equal(q('.ai-question legend').textContent,'1. <img src=x onerror=alert(1)>'); assert.equal(q('.ai-question img'),null);
  q('.ai-question input').checked=true; q('.ai-question button').click(); assert.match(q('.ai-question .journey-note').textContent,/Correct/); a.dom.window.close();
});
test('five primary destinations, accessible settings, and task controls', () => {
  const a=app(),{q,d,click,page,w}=a;
  assert.equal(d.querySelectorAll('.bottom-nav a').length,5);
  assert.equal(d.querySelectorAll('.sidebar nav .nav-link').length,5);
  assert.equal(q('.settings-link').getAttribute('href'),'#profile');
  page('tasks'); assert.equal(q('.task-tools').open,false); click('.task-tools summary'); assert.equal(q('.task-tools').open,true);
  page('home'); click('#home-quick-add'); assert.equal(q('#home-quick-add').getAttribute('aria-expanded'),'true');
  d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true})); assert.equal(q('#home-quick-add').getAttribute('aria-expanded'),'false'); a.dom.window.close();
});
test('PDF page ranges are bounded, deduplicated and sorted', () => {
  const a=app(),{w}=a;
  assert.equal(JSON.stringify(w.parsePdfPages('4, 1-3, 2',5)),'[1,2,3,4]');
  assert.equal(JSON.stringify(w.parsePdfPages('',3)),'[1,2,3]');
  assert.throws(()=>w.parsePdfPages('3-1',5));
  assert.throws(()=>w.parsePdfPages('2-51',50));
  assert.throws(()=>w.parsePdfPages('',51));
  assert.throws(()=>w.parsePdfPages('1,',3));
  a.dom.window.close();
});

test('PDF AI drafts require citations, can be edited, regenerated and explicitly saved', async () => {
  const a=app(),{w,q,click,page}=a; page('subjects'); click('.subject-open'); page('subject-workspace');
  w.__setPdfTestState();
  q('#pdf-text').value='--- Page 1 ---\nA source fact'; q('#pdf-ai-consent').checked=true; q('#pdf-ai-type').value='flashcards';
  let sent; w.StudyUpdater={requestStudyAi(action,text){sent={action,text};}};
  click('#pdf-ai-generate'); assert.equal(sent.action,'flashcards');
  w.dispatchEvent(new w.CustomEvent('study-ai-result',{detail:{ok:true,text:JSON.stringify([{question:'Question',answer:'Missing citation'}])}}));
  assert.match(q('#pdf-ai-status').textContent,/missing valid/); assert.equal(q('#pdf-ai-review').children.length,0);
  click('#pdf-ai-generate'); w.dispatchEvent(new w.CustomEvent('study-ai-result',{detail:{ok:true,text:JSON.stringify([{question:'Question',answer:'Fact [Page 1]'},{question:'Other',answer:'Fact [Page 1]'}])}}));
  assert.equal(q('#pdf-ai-review').children.length,2); assert.equal(w.localStorage.getItem('sf-subject-items'),null);
  q('#pdf-ai-review textarea').value='Edited question'; q('#pdf-ai-review textarea').dispatchEvent(new w.Event('input'));
  q('#pdf-ai-review .toolkit-item:last-child button').click(); assert.equal(q('#pdf-ai-review').children.length,1);
  q('#pdf-ai-review .toolkit-item button:last-child').click(); assert.match(sent.text,/exactly one replacement/);
  w.dispatchEvent(new w.CustomEvent('study-ai-result',{detail:{ok:true,text:JSON.stringify([{question:'Replacement',answer:'Fact [Page 1]'}])}}));
  assert.equal(q('#pdf-ai-review textarea').value,'Replacement'); click('#pdf-ai-save');
  const item=JSON.parse(w.localStorage.getItem('sf-subject-items'))[0]; assert.equal(item.type,'flashcard'); assert.deepEqual(item.sourcePages,[1]); assert.equal(item.sourcePdfId,'pdf-id'); a.dom.window.close();
});

test('PDF backup restores originals, rejects tampering and keeps v1 backups compatible', async () => {
  const a=app({'sf-notes':'before'}), {w,q,click,page}=a; page('profile');
  const bytes=new TextEncoder().encode('%PDF-1.4\nbackup test');
  const digest=await webcrypto.subtle.digest('SHA-256',bytes); const hash=Buffer.from(digest).toString('hex');
  const record={id:'default-0:'+hash,subjectId:'default-0',name:'source.pdf',createdAt:new Date().toISOString(),bytes:bytes.buffer};
  await w.pdfStoreOperation('readwrite',store=>store.add(record)); click('#backup-create');
  for(let i=0;i<100 && !q('#backup-data').value;i++) await new Promise(r=>setTimeout(r,10));
  const backup=JSON.parse(q('#backup-data').value); assert.equal(backup.version,2); assert.equal(backup.pdfs.length,1);
  await w.pdfStoreOperation('readwrite',store=>store.delete(record.id));
  const tampered=structuredClone(backup); tampered.pdfs[0].data=Buffer.from('%PDF-1.4\ntampered').toString('base64'); q('#backup-data').value=JSON.stringify(tampered); click('#backup-restore');
  for(let i=0;i<100 && !q('#backup-status').textContent.includes('invalid');i++) await new Promise(r=>setTimeout(r,10));
  assert.match(q('#backup-status').textContent,/invalid/); assert.equal(await w.pdfStoreOperation('readonly',store=>store.count()),0);
  q('#backup-data').value=JSON.stringify(backup); click('#backup-restore');
  for(let i=0;i<100 && await w.pdfStoreOperation('readonly',store=>store.count())===0;i++) await new Promise(r=>setTimeout(r,10));
  const restored=await w.pdfStoreOperation('readonly',store=>store.get(record.id)); assert.equal(restored.name,'source.pdf'); assert.deepEqual([...new Uint8Array(restored.bytes)],[...bytes]); a.dom.window.close();
});

test('web AI requires sign-in and native bridge remains available', () => {
  const a=app(),{w,q,submit,page}=a; page('study-ai'); q('#ai-input').value='Text'; q('#ai-consent').checked=true;
  submit('#ai-form'); assert.match(q('#ai-status').textContent,/Connect your Google account/);
  let request; w.StudyUpdater={requestStudyAi(action,text){request={action,text};}}; submit('#ai-form');
  assert.equal(request.action,'summary'); assert.equal(request.text,'Text');
  w.dispatchEvent(new w.CustomEvent('study-ai-result',{detail:{ok:true,text:'Native still works'}}));
  assert.equal(q('#ai-output').value,'Native still works'); a.dom.window.close();
});

test('pre-board syllabus adds every PDF subject without overwriting or duplicating progress', () => {
  const existing=[{id:'s1',name:'Science',chapters:[{id:'c1',name:'Life Processes',done:true}]},{id:'m1',name:'Maths',chapters:[{id:'mchapter',name:'My maths chapter',done:true}]}];
  const a=app({'sf-subjects':existing,'sf-subject-items':[{id:'n1',subjectId:'s1',type:'note',title:'My note',content:'My work',tag:'',favorite:false,createdAt:'2026-01-01',updatedAt:'2026-01-01'}]}),{w,q,click,page}=a;
  page('subjects'); w.confirm=()=>false; click('#import-preboard'); let result=JSON.parse(w.localStorage.getItem('sf-subjects'));
  assert.deepEqual(result.map(s=>s.name).sort(),['Artificial Intelligence','English','Hindi','Maths','PAT','Sanskrit','Science','Social Science'].sort());
  const science=result.find(s=>s.name==='Science'); assert.deepEqual(science.chapters.find(c=>c.id==='c1'),existing[0].chapters[0]); assert.equal(science.chapters.filter(c=>c.name.toLowerCase().includes('life processes')).length,1);
  assert(result.find(s=>s.name==='Maths').chapters.some(c=>c.name.includes('individual chapters not listed'))); assert.equal(JSON.parse(w.localStorage.getItem('sf-subject-items'))[0].content,'My work');
  assert(result.flatMap(s=>s.chapters).every(chapter=>chapter.name.length <= 120)); assert.match(q('#import-preboard-status').textContent,/Existing work was kept/);
  const before=JSON.stringify(result); click('#import-preboard'); result=JSON.parse(w.localStorage.getItem('sf-subjects')); assert.equal(JSON.stringify(result),before); assert.match(q('#import-preboard-status').textContent,/already added/); a.dom.window.close();
});

test('Maths material imports chapters and source-labelled notes without overwriting edits', () => {
  const existing=[{id:'math-existing',name:'Maths',chapters:[{id:'done',name:'Polynomials',done:true}]}];
  const a=app({'sf-subjects':existing}),{w,q,click,page}=a; page('subjects'); click('#import-maths-material');
  const subjects=JSON.parse(w.localStorage.getItem('sf-subjects')), notes=JSON.parse(w.localStorage.getItem('sf-subject-items'));
  assert.equal(subjects.length,1); assert.equal(subjects[0].chapters.length,13); assert.equal(subjects[0].chapters[0].done,true); assert.equal(notes.length,13);
  assert(notes.every(n=>n.subjectId==='math-existing' && n.content.includes('Source: jemh1') && n.content.includes('PDF page')));
  assert(!notes.some(n=>n.sourceKey==='ncert-maths-2026-27-ch-1')); assert.match(q('#import-maths-status').textContent,/Chapter 1 was not supplied/);
  const before=w.localStorage.getItem('sf-subject-items'); click('#import-maths-material'); assert.equal(w.localStorage.getItem('sf-subject-items'),before); assert.match(q('#import-maths-status').textContent,/already added/);
  assert(q('[aria-label="View notes for Polynomials"]')); a.dom.window.close();
});

test('Social Science notes import both supplied books without replacing syllabus or progress', () => {
  const a=app(),{w,q,click,page}=a; page('subjects'); click('#import-preboard');
  const before=JSON.parse(w.localStorage.getItem('sf-subjects')); const social=before.find(s=>s.name==='Social Science'); assert.equal(social.chapters.length,20);
  const saved=before.map(s=>s.id===social.id?{...s,chapters:s.chapters.map((c,i)=>i===0?{...c,done:true}:c)}:s);
  w.localStorage.setItem('sf-subjects',JSON.stringify(saved)); a.dom.window.close();
  const b=app({'sf-subjects':saved}),{w:win,q:query,click:press,page:route}=b; route('subjects'); press('#import-social-material');
  const after=JSON.parse(win.localStorage.getItem('sf-subjects')); const subject=after.find(s=>s.name==='Social Science'); const notes=JSON.parse(win.localStorage.getItem('sf-subject-items'));
  assert.equal(subject.chapters.length,20); assert(subject.chapters[0].done); assert.equal(notes.length,8);
  assert.equal(notes.filter(n=>n.title.startsWith('Political Science')).length,5); assert.equal(notes.filter(n=>n.title.startsWith('Economics')).length,3);
  assert(notes.every(n=>n.content.includes('Source: jess') && n.content.includes('PDF pages'))); assert(query('[aria-label="View notes for Political Science: Power Sharing"]'));
  const snapshot=win.localStorage.getItem('sf-subject-items'); press('#import-social-material'); assert.equal(win.localStorage.getItem('sf-subject-items'),snapshot); assert.match(query('#import-social-status').textContent,/already added/); b.dom.window.close();
});

test('revision notes have readable sections and preserve edited content without changing saved data', () => {
  const a=app(),{w,q,click,page}=a; page('subjects'); click('#import-maths-material');
  const stored=w.localStorage.getItem('sf-subject-items'); click('.subject-open'); page('subject-workspace');
  const row=[...w.document.querySelectorAll('.subject-resource')].find(el=>el.textContent.includes('Ch 2: Polynomials'));
  assert(row); assert(row.querySelector('.revision-note summary')); assert.deepEqual([...row.querySelectorAll('.revision-section h4')].map(h=>h.textContent),['Core idea','Key formula','Worked example','Understand more','Practice • with answer']);
  assert(row.textContent.includes('Source: jemh102.pdf')); assert.equal(w.localStorage.getItem('sf-subject-items'),stored);
  row.querySelector('.subject-resource-actions button:nth-child(2)').click(); q('#subject-item-content').value='My own edited text\n<img src=x onerror=alert(1)>'; q('#subject-item-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  const edited=[...w.document.querySelectorAll('.subject-resource')].find(el=>el.textContent.includes('Ch 2: Polynomials')); assert(edited.querySelector('.revision-edited').textContent.includes('<img src=x onerror=alert(1)>')); assert.equal(edited.querySelector('img'),null);
  a.dom.window.close();
});

test('detailed note upgrade preserves user edits, favourites and other notes', () => {
  const first=app(),{w,click,page}=first; page('subjects'); click('#import-maths-material'); click('#import-social-material');
  const subjects=JSON.parse(w.localStorage.getItem('sf-subjects')), notes=JSON.parse(w.localStorage.getItem('sf-subject-items'));
  assert.equal(notes.length,21); assert(notes.every(item=>item.content.includes('Understand more:') && item.content.includes('Practice (created for revision):')));
  const previous=notes.map(item=>{const [base,rest]=item.content.split('\n\nUnderstand more: ');return {...item,content:base+'\n\nSource: '+rest.split('\n\nSource: ')[1]};});
  previous[0].favorite=true; previous[0].updatedAt='2026-02-01'; previous[1].content='My carefully edited notes';
  first.dom.window.close(); const next=app({'sf-subjects':subjects,'sf-subject-items':previous}), updated=JSON.parse(next.w.localStorage.getItem('sf-subject-items'));
  assert(updated[0].content.includes('Understand more:')); assert.equal(updated[0].favorite,true); assert.equal(updated[0].updatedAt,'2026-02-01');
  assert.equal(updated[1].content,'My carefully edited notes'); assert.equal(updated.length,21); next.dom.window.close();
});

test('book practice adds 42 answered questions without overwriting existing work', () => {
  const a=app({'sf-notes':'keep this note'}),{w,click,page}=a; page('subjects'); click('#import-preboard'); click('#import-book-practice');
  const items=JSON.parse(w.localStorage.getItem('sf-subject-items')); assert.equal(items.length,42); assert(items.every(item=>item.type==='quiz' && item.content.includes('Source chapter:') && item.title.length<=180));
  assert.equal(items.filter(item=>item.sourceKey.startsWith('book-practice-maths')).length,26);
  assert.equal(items.filter(item=>item.sourceKey.startsWith('book-practice-political-science')).length,10);
  assert.equal(items.filter(item=>item.sourceKey.startsWith('book-practice-economics')).length,6);
  const old=w.localStorage.getItem('sf-subject-items'); click('#import-book-practice'); assert.equal(w.localStorage.getItem('sf-subject-items'),old); assert.equal(JSON.parse(w.localStorage.getItem('sf-notes')),'keep this note'); a.dom.window.close();
});

test('Science starter notes and practice preserve progress and avoid duplicate imports', () => {
  const a=app(),{w,q,click,page}=a; page('subjects'); click('#import-preboard');
  const original=JSON.parse(w.localStorage.getItem('sf-subjects')); const science=original.find(s=>s.name==='Science'); assert.equal(science.chapters.length,13);
  click('#import-science-material'); const subjects=JSON.parse(w.localStorage.getItem('sf-subjects')); const notes=JSON.parse(w.localStorage.getItem('sf-subject-items'));
  assert.equal(subjects.find(s=>s.name==='Science').chapters.length,13); assert.equal(notes.length,26); assert.equal(notes.filter(n=>n.type==='note').length,13); assert.equal(notes.filter(n=>n.type==='quiz').length,13); assert(notes.filter(n=>n.type==='note').every(n=>n.content.includes('not a complete textbook')));
  const saved=w.localStorage.getItem('sf-subject-items'); click('#import-science-material'); assert.equal(w.localStorage.getItem('sf-subject-items'),saved); assert.match(q('#import-science-status').textContent,/already added/); a.dom.window.close();
});
