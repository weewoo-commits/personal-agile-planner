'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {empty,saveTask,stats,validate,finish,remove} = require('../model.js');
const task = (id,status='todo',points=2) => ({id,title:'Задача '+id,priority:2,status,points});
const add = (...items) => items.reduce(saveTask,empty());
test('Пустой спринт даёт 0%, завершение запрещено',()=>{
  assert.equal(stats(empty()).percent,0);
  assert.throws(()=>finish(empty(),'26.12.2026'));
});
test('Оценки бэклога не попадают в знаменатель',()=>{
  const s = add(task('a','backlog',8),task('b','todo',2),task('c','doing',3),task('d','done',3));
  assert.deepEqual(stats(s),{total:8,earned:3,count:3,done:1,percent:38});
});
test('Повторное сохранение заменяет карточку, удаление снижает итог',()=>{
  const s = add(task('a'),task('a','done',5));
  assert.equal(s.tasks.length,1);
  assert.equal(stats(s).percent,100);
  assert.equal(stats(remove(s,'a')).total,0);
});
test('Третья активная задача отклоняется без потери данных',()=>{
  const s = add(task('a','doing'),task('b','doing'),task('c'));
  assert.throws(()=>saveTask(s,task('c','doing')),/лимит/);
  assert.equal(s.tasks[2].status,'todo');
  assert.throws(()=>validate({...s,limit:1}));
});
test('После освобождения места можно начать следующую задачу',()=>{
  const s = add(task('a','doing'),task('b','doing'),task('a','done'),task('c','doing'));
  assert.equal(stats(s).done,1);
  assert.equal(s.tasks.filter(t=>t.status==='doing').length,2);
});
test('Отклоняются пробелы, неверные оценки и неизвестные статусы',()=>{
  for (const patch of [{title:'    '},{points:0},{points:4},{priority:4},{status:'other'}])
    assert.throws(()=>saveTask(empty(),{...task('a'),...patch}));
});
test('Резервная копия восстанавливается, дубликаты и неверная версия отклоняются',()=>{
  const s = add(task('a'));
  assert.deepEqual(validate(JSON.parse(JSON.stringify(s))),s);
  assert.throws(()=>validate({...s,tasks:[task('a'),task('a')]}));
  assert.throws(()=>validate({...s,version:2}));
});
test('После закрытия сохраняется итог, незавершённое возвращается в бэклог',()=>{
  const s = finish(add(task('a','doing'),task('b','done',3),task('c','backlog')),'26.12.2026');
  assert.deepEqual(s.tasks.map(t=>t.status),['backlog','backlog']);
  assert.equal(s.history[0].earned,3);
  assert.equal(s.history[0].total,5);
  assert.equal(stats(s).percent,0);
});

