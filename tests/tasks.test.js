const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScript } = require('./helpers/load-browser-script.js');

const { pluralize, statusText, filterTasks, filterEmptyText } = loadBrowserScript('js/tasks.js', 'TodoTasks');

const task = (id, completed) => ({ id, title: 'Задача ' + id, completed });

test('pluralize: 1 задача', () => {
  assert.equal(pluralize(1, ['задача', 'задачи', 'задач']), 'задача');
});

test('pluralize: 2–4 задачи', () => {
  assert.equal(pluralize(2, ['задача', 'задачи', 'задач']), 'задачи');
  assert.equal(pluralize(4, ['задача', 'задачи', 'задач']), 'задачи');
});

test('pluralize: 5 и больше — задач', () => {
  assert.equal(pluralize(5, ['задача', 'задачи', 'задач']), 'задач');
  assert.equal(pluralize(11, ['задача', 'задачи', 'задач']), 'задач');
  assert.equal(pluralize(0, ['задача', 'задачи', 'задач']), 'задач');
});

test('pluralize: 21, 22, 25, 101, 111', () => {
  const forms = ['задача', 'задачи', 'задач'];
  assert.equal(pluralize(21, forms), 'задача');
  assert.equal(pluralize(22, forms), 'задачи');
  assert.equal(pluralize(25, forms), 'задач');
  assert.equal(pluralize(101, forms), 'задача');
  assert.equal(pluralize(111, forms), 'задач');
});

test('statusText: пустой список зовёт добавить первую задачу', () => {
  assert.equal(statusText([]), 'Пока задач нет. Добавьте первую.');
});

test('statusText: часть задач выполнена', () => {
  const tasks = [task('a', true), task('b', true), task('c', false), task('d', false), task('e', false)];
  assert.equal(statusText(tasks), 'Выполнено 2 из 5');
});

test('statusText: ничего не выполнено', () => {
  assert.equal(statusText([task('a', false)]), 'Выполнено 0 из 1');
});

test('statusText: всё выполнено', () => {
  const tasks = [task('a', true), task('b', true)];
  assert.equal(statusText(tasks), 'Выполнено 2 из 2');
});

test('filterTasks: all возвращает все задачи в исходном порядке', () => {
  const tasks = [task('a', true), task('b', false), task('c', true)];
  assert.deepEqual(filterTasks(tasks, 'all').map((t) => t.id), ['a', 'b', 'c']);
});

test('filterTasks: active — только невыполненные', () => {
  const tasks = [task('a', true), task('b', false), task('c', false)];
  assert.deepEqual(filterTasks(tasks, 'active').map((t) => t.id), ['b', 'c']);
});

test('filterTasks: completed — только выполненные', () => {
  const tasks = [task('a', true), task('b', false), task('c', true)];
  assert.deepEqual(filterTasks(tasks, 'completed').map((t) => t.id), ['a', 'c']);
});

test('filterTasks: неизвестный фильтр считается как all', () => {
  const tasks = [task('a', true), task('b', false)];
  assert.deepEqual(filterTasks(tasks, 'что-то').map((t) => t.id), ['a', 'b']);
});

test('filterEmptyText: подсказка для пустого фильтра', () => {
  assert.equal(filterEmptyText('active'), 'Все задачи выполнены.');
  assert.equal(filterEmptyText('completed'), 'Выполненных задач пока нет.');
  assert.equal(filterEmptyText('all'), '');
});
