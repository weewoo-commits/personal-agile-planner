'use strict';
const $ = id => document.getElementById(id);
const labels = ['Бэклог','К выполнению','В работе','Готово'];
const priority = ['', 'Высокий', 'Средний', 'Низкий'];
const key = 'rhythm.personal.v1';
let state = Planner.empty(), editing, storageError = '';
try {
  const saved = localStorage.getItem(key);
  if (saved !== null) state = Planner.validate(JSON.parse(saved));
} catch {
  storageError = 'Не удалось прочитать данные. Проверьте доступ к хранилищу или загрузите резервную копию.';
}
function element(tag,text,cls) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function change(action,dialog) {
  const message = dialog ? dialog.querySelector('[role=alert]') : $('notice');
  try {
    const next = Planner.validate(action());
    if (storageError && !confirm('Старое хранилище недоступно. Продолжить с текущей доской?')) return;
    try {
      localStorage.setItem(key,JSON.stringify(next));
      storageError = '';
    } catch { storageError = 'Сохранение недоступно. Скачайте копию перед закрытием страницы.'; }
    state = next;
    if (dialog) dialog.close();
    render();
  } catch (e) { message.textContent = e.message; }
}
function edit(t) {
  editing = t.id;
  const f = $('form').elements;
  $('editorTitle').textContent = editing ? 'Карточка задачи' : 'Новая задача';
  $('remove').hidden = !editing;
  for (const k of ['title','priority','points','status']) f[k].value = t[k];
  $('form').querySelector('[role=alert]').textContent = '';
  $('task').showModal();
  f.title.focus();
}
function create(status = 'backlog') {edit({title:'', priority:2, points:1, status});}
function card(t,i) {
  const item = element('article');
  const line = element('div',undefined,'badges');
  line.append(element('span',priority[t.priority],'level p'+t.priority),
    element('span', t.points+' б.','points'));
  const name = element('button',t.title,'taskName');
  name.title = 'Изменить задачу';
  name.onclick = () => edit(t);
  const links = element('div',undefined,'moves');
  for (const n of [i-1,i+1]) {
    if (n<0 || n>=labels.length) continue;
    const btn = element('button',n<i ? '←' : ['В спринт →','Начать →','Завершить →'][i]);
    btn.title = 'Перенести в «'+labels[n]+'»';
    btn.setAttribute('aria-label',btn.title+' — '+t.title);
    btn.onclick = () => change(() => Planner.saveTask(state,{...t,status:Planner.columns[n]}));
    links.append(btn);
  }
  item.append(line,name,links);
  return item;
}
function render() {
  const s = Planner.stats(state);
  $('title').textContent = state.title;
  $('percent').textContent = s.percent+'%';
  $('progress').value = s.percent;
  $('score').textContent = s.earned+' / '+s.total;
  $('count').textContent = s.done+' / '+s.count;
  $('load').textContent = state.tasks.filter(t => t.status==='doing').length+' / '+state.limit;
  $('notice').textContent = storageError;
  $('board').replaceChildren();
  Planner.columns.forEach((status,i) => {
    const tasks = state.tasks.filter(t=>t.status===status).sort((a,b)=>a.priority-b.priority);
    const column = element('section',undefined,'column '+status);
    const head = element('h3',labels[i]);
    head.append(element('span',tasks.length));
    const add = element('button','＋','add');
    add.title = 'Добавить в «'+labels[i]+'»';
    add.setAttribute('aria-label',add.title);
    add.onclick = () => create(status);
    head.append(add);
    column.append(head,...tasks.map(t=>card(t,i)));
    if (!tasks.length) {
      const blank = element('button','＋ Добавить задачу','blank');
      blank.onclick = add.onclick;
      column.append(blank);
    }
    $('board').append(column);
  });
}
$('new').onclick = () => create();
$('form').onsubmit = e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  change(()=>Planner.saveTask(state,{...data, id:editing || crypto.randomUUID(),
    priority:+data.priority, points:+data.points}),$('task'));
};
$('remove').onclick = () => {
  if (confirm('Удалить эту задачу?')) change(()=>Planner.remove(state,editing),$('task'));
};
$('settings').onclick = () => {
  const f = $('optform').elements;
  f.title.value = state.title;
  f.limit.value = state.limit;
  $('options').querySelector('[role=alert]').textContent = '';
  $('options').showModal();
};
$('optform').onsubmit = e => {
  e.preventDefault();
  const f = e.target.elements;
  change(()=>({...state, title:f.title.value.trim(),limit:+f.limit.value}),$('options'));
};
$('finish').onclick = () => {
  if (confirm('Сохранить итог и начать новый спринт? Незавершённые дела вернутся в бэклог. В истории останутся только итоги.'))
    change(()=>Planner.finish(state,new Date().toLocaleDateString('ru-RU')));
};
$('history').onclick = () => {
  $('results').replaceChildren();
  if (!state.history.length) $('results').textContent = 'Завершённых спринтов пока нет.';
  for (const h of state.history) {
    $('results').append(element('h3',h.title),element('p',h.date+' · Задачи '+h.done+' / '+h.count+' · Баллы '+h.earned+' / '+h.total));
  }
  $('archive').showModal();
};
$('backup').onclick = () => {
  const link = element('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
  link.download = 'ритм-'+new Date().toISOString().slice(0,10)+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
$('restore').onclick = () => $('file').click();
$('file').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = Planner.validate(JSON.parse(await file.text()));
    if (confirm('Заменить текущую доску данными из копии?')) change(()=>data);
  } catch { $('notice').textContent = 'Файл не подходит. Доска не изменилась.'; }
};
document.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
render();

