const {test} = require('node:test');
const assert = require('node:assert/strict');
const {JSDOM, VirtualConsole} = require('jsdom');
const fs = require('node:fs');
const html = fs.readFileSync('index.html', 'utf8');
const script = fs.readFileSync('app.js', 'utf8');
function app(seed = {}) {
  const virtualConsole = new VirtualConsole();
  const errors = [];
  virtualConsole.on('jsdomError', e => { if (!e.message.includes('navigation')) errors.push(e); });
  const dom = new JSDOM(html, {url:'https://study.superfortnight.local/', runScripts:'outside-only', virtualConsole,
    beforeParse(w) { w.scrollTo = () => {}; w.alert = () => {}; w.confirm = () => true; w.TextEncoder = TextEncoder;
      w.localStorage.setItem('sf-tour-complete','true'); w.localStorage.setItem('sf-update-seen','2026-12-15-private-backup');
      for (const [key,value] of Object.entries(seed)) w.localStorage.setItem(key,JSON.stringify(value)); }});
  const w = dom.window, d = w.document; w.eval(script);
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
test('subject items, safe PDF links, search, and backup', () => {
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
  page('profile'); click('#backup-create'); const data=JSON.parse(q('#backup-data').value).data; assert.equal(data['sf-subject-items'].length,3); assert.equal(data['sf-notes'],'Original note'); assert.deepEqual(errors,[]); a.dom.window.close();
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
