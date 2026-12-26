'use strict';
const Planner = (() => {
  const columns = ['backlog', 'todo', 'doing', 'done'];
  const points = [1, 2, 3, 5, 8];
  function empty() {
    return {version: 1, title: 'Первый спринт', limit: 2, tasks: [], history: []};
  }
  function ensure(valid, message = 'Проверьте содержимое файла') {
    if (!valid) throw new Error(message);
  }
  const titleOk = s => typeof s === 'string' && s.trim().length > 0 && s.length <= 100;
  const natural = n => Number.isSafeInteger(n) && n >= 0;
  function validate(s) {
    ensure(s && s.version === 1 && Array.isArray(s.tasks) && Array.isArray(s.history));
    ensure(titleOk(s.title), 'Укажите название спринта');
    ensure(Number.isInteger(s.limit) && s.limit >= 1 && s.limit <= 9, 'Лимит должен быть от 1 до 9');
    const ids = new Set();
    for (const t of s.tasks) {
      ensure(t && titleOk(t.id) && !ids.has(t.id), 'Некорректный номер задачи');
      ids.add(t.id);
      ensure(titleOk(t.title), 'Укажите название задачи');
      ensure(columns.includes(t.status) && points.includes(t.points) && [1,2,3].includes(t.priority));
    }
    for (const h of s.history) {
      ensure(h && titleOk(h.title) && titleOk(h.date) && [h.count,h.done,h.total,h.earned].every(natural));
      ensure(h.done <= h.count && h.earned <= h.total && h.total >= h.count && h.total <= h.count * 8);
    }
    ensure(s.tasks.filter(t => t.status === 'doing').length <= s.limit,
      'Достигнут лимит. Завершите одну из начатых задач или измените лимит спринта.');
    return s;
  }
  function stats(s) {
    const plan = s.tasks.filter(t => t.status !== 'backlog');
    const ready = plan.filter(t => t.status === 'done');
    const sum = a => a.reduce((n,t) => n + t.points, 0);
    const total = sum(plan), earned = sum(ready);
    return {count: plan.length, done: ready.length, total, earned,
      percent: total ? Math.round(100 * earned / total) : 0};
  }
  function saveTask(s,t) {
    const tasks = s.tasks.filter(x => x.id !== t.id);
    return validate({...s, tasks: [...tasks, {...t, title:t.title.trim()}]});
  }
  function remove(s,id) {
    return validate({...s, tasks: s.tasks.filter(x => x.id !== id)});
  }
  function finish(s,date) {
    const st = stats(s);
    ensure(st.count, 'В спринте пока нет задач');
    const history = [{...st,title:s.title,date},...s.history];
    const tasks = s.tasks.filter(t => t.status !== 'done').map(t => ({...t,status:'backlog'}));
    return validate({...s, title:'Спринт № ' + (history.length + 1), tasks, history});
  }
  return {columns, empty, validate, stats, saveTask, remove, finish};
})();
if (typeof module !== 'undefined') module.exports = Planner;

