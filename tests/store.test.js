const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScript } = require('./helpers/load-browser-script.js');
const { memoryStorage } = require('./helpers/memory-storage.js');

const { createStore, STORAGE_KEY } = loadBrowserScript('js/store.js', 'TodoStore');

function newStore(initial) {
  let next = 0;
  const storage = memoryStorage(initial);
  const store = createStore({ storage, generateId: () => 't' + ++next });
  return { store, storage };
}

function titles(store) {
  return store.all().map((task) => task.title);
}

test('add возвращает задачу без пробелов по краям и сохраняет её', () => {
  const { store, storage } = newStore();
  assert.deepEqual(store.add('  Купить хлеб  '), { id: 't1', title: 'Купить хлеб', completed: false });
  assert.deepEqual(JSON.parse(storage.dump()[STORAGE_KEY]), [
    { id: 't1', title: 'Купить хлеб', completed: false },
  ]);
});

test('add: пустые названия и пробелы игнорируются', () => {
  const { store, storage } = newStore();
  assert.equal(store.add(''), null);
  assert.equal(store.add('   '), null);
  assert.deepEqual(store.all(), []);
  assert.deepEqual(storage.dump(), {});
});

test('add: не-строка игнорируется', () => {
  const { store } = newStore();
  assert.equal(store.add(null), null);
  assert.equal(store.add(undefined), null);
  assert.equal(store.add(42), null);
  assert.deepEqual(store.all(), []);
});

test('add: новая задача оказывается сверху', () => {
  const { store } = newStore();
  store.add('Первая');
  store.add('Вторая');
  assert.deepEqual(titles(store), ['Вторая', 'Первая']);
});

test('add: у задач разные id', () => {
  const store = createStore({ storage: memoryStorage() });
  const a = store.add('Раз');
  const b = store.add('Два');
  assert.notEqual(a.id, b.id);
});

test('add: название обрезается до 200 символов', () => {
  const { store } = newStore();
  assert.equal(store.add('x'.repeat(250)).title.length, 200);
});

test('toggle переключает выполненность туда и обратно', () => {
  const { store, storage } = newStore();
  const task = store.add('Позвонить маме');
  assert.equal(store.toggle(task.id).completed, true);
  assert.equal(JSON.parse(storage.dump()[STORAGE_KEY])[0].completed, true);
  assert.equal(store.toggle(task.id).completed, false);
  assert.equal(store.all()[0].completed, false);
});

test('toggle: неизвестный id → null', () => {
  const { store } = newStore();
  store.add('Раз');
  assert.equal(store.toggle('нет'), null);
});

test('remove удаляет задачу и возвращает её', () => {
  const { store, storage } = newStore();
  const task = store.add('Раз');
  store.add('Два');
  assert.deepEqual(store.remove(task.id), { id: task.id, title: 'Раз', completed: false });
  assert.deepEqual(titles(store), ['Два']);
  assert.equal(JSON.parse(storage.dump()[STORAGE_KEY]).length, 1);
});

test('remove: неизвестный id → null', () => {
  const { store } = newStore();
  store.add('Раз');
  assert.equal(store.remove('нет'), null);
  assert.equal(store.all().length, 1);
});

test('restore возвращает удалённую задачу на прежнее место', () => {
  const { store } = newStore();
  store.add('A');
  const b = store.add('B');
  store.add('C');
  store.remove(b.id);
  assert.deepEqual(store.restore().map((t) => t.title), ['B']);
  assert.deepEqual(titles(store), ['C', 'B', 'A']);
});

test('restore возвращает удалённую первую задачу наверх', () => {
  const { store } = newStore();
  const a = store.add('A');
  store.add('B');
  store.remove(a.id);
  store.restore();
  assert.deepEqual(titles(store), ['B', 'A']);
});

test('restore без удаления возвращает пустой массив', () => {
  const { store } = newStore();
  store.add('A');
  assert.deepEqual(store.restore(), []);
  assert.deepEqual(titles(store), ['A']);
});

test('restore после добавления новых задач ставит задачу под прежнего соседа сверху', () => {
  const { store } = newStore();
  store.add('A');
  const b = store.add('B');
  store.add('C');
  store.remove(b.id);
  store.add('D');
  store.restore();
  assert.deepEqual(titles(store), ['D', 'C', 'B', 'A']);
});

test('restore срабатывает только один раз', () => {
  const { store } = newStore();
  const a = store.add('A');
  store.remove(a.id);
  assert.deepEqual(store.restore().map((t) => t.title), ['A']);
  assert.deepEqual(store.restore(), []);
  assert.deepEqual(titles(store), ['A']);
});

test('clearCompleted удаляет только выполненные и возвращает их', () => {
  const { store, storage } = newStore();
  const a = store.add('A');
  store.add('B');
  const c = store.add('C');
  store.add('D');
  store.toggle(a.id);
  store.toggle(c.id);
  assert.deepEqual(store.clearCompleted().map((t) => t.title), ['C', 'A']);
  assert.deepEqual(titles(store), ['D', 'B']);
  assert.deepEqual(JSON.parse(storage.dump()[STORAGE_KEY]).map((t) => t.title), ['D', 'B']);
});

test('restore после clearCompleted возвращает все задачи на свои места', () => {
  const { store } = newStore();
  const a = store.add('A');
  store.add('B');
  const c = store.add('C');
  store.add('D');
  store.toggle(a.id);
  store.toggle(c.id);
  store.clearCompleted();
  store.restore();
  assert.deepEqual(titles(store), ['D', 'C', 'B', 'A']);
});

test('clearCompleted без выполненных возвращает пустой массив', () => {
  const { store } = newStore();
  store.add('A');
  assert.deepEqual(store.clearCompleted(), []);
  assert.deepEqual(titles(store), ['A']);
});

test('all возвращает копии: изменение результата не трогает хранилище', () => {
  const { store } = newStore();
  store.add('A');
  const list = store.all();
  list[0].title = 'взлом';
  list[0].completed = true;
  list.push({ id: 'x', title: 'лишняя', completed: false });
  assert.deepEqual(store.all(), [{ id: 't1', title: 'A', completed: false }]);
});

test('counts считает все, активные и выполненные', () => {
  const { store } = newStore();
  assert.deepEqual(store.counts(), { total: 0, active: 0, completed: 0 });
  const a = store.add('A');
  store.add('B');
  store.add('C');
  store.toggle(a.id);
  assert.deepEqual(store.counts(), { total: 3, active: 2, completed: 1 });
});

test('новое хранилище читает сохранённые задачи', () => {
  const saved = [{ id: 'a', title: 'Старая', completed: true }, { id: 'b', title: 'Новая', completed: false }];
  const { store } = newStore({ [STORAGE_KEY]: JSON.stringify(saved) });
  assert.deepEqual(store.all(), saved);
});

test('новое хранилище читает только свой ключ', () => {
  const storage = memoryStorage({ 'чужой:ключ': JSON.stringify([{ id: 'a', title: 'Чужая', completed: false }]) });
  const store = createStore({ storage, key: 'мой:ключ', generateId: () => 't1' });
  store.add('Моя');
  assert.deepEqual(titles(store), ['Моя']);
  assert.equal(JSON.parse(storage.dump()['мой:ключ'])[0].title, 'Моя');
});

test('битый JSON в хранилище даёт пустой список и не отключает сохранение', () => {
  const { store } = newStore({ [STORAGE_KEY]: '{не json' });
  assert.deepEqual(store.all(), []);
  assert.equal(store.isPersistent(), true);
  assert.equal(store.add('Новая').title, 'Новая');
});

test('не массив в хранилище даёт пустой список', () => {
  const { store } = newStore({ [STORAGE_KEY]: JSON.stringify({ id: 'a', title: 'A', completed: false }) });
  assert.deepEqual(store.all(), []);
});

test('записи неправильной формы отбрасываются', () => {
  const saved = [
    { id: 'ok', title: 'Годная', completed: false },
    null,
    'строка',
    { id: '', title: 'Без id', completed: false },
    { id: 'x', title: 5, completed: false },
    { id: 'y', title: 'C', completed: 'да' },
    { id: 'z', title: 'Без флага' },
  ];
  const { store } = newStore({ [STORAGE_KEY]: JSON.stringify(saved) });
  assert.deepEqual(store.all(), [{ id: 'ok', title: 'Годная', completed: false }]);
});

test('рабочее хранилище: isPersistent() === true', () => {
  const { store } = newStore();
  assert.equal(store.isPersistent(), true);
});

test('хранилище с ошибками не мешает работе со списком в памяти', () => {
  const broken = {
    getItem: () => { throw new Error('Доступ запрещён'); },
    setItem: () => { throw new Error('Доступ запрещён'); },
  };
  const store = createStore({ storage: broken, generateId: () => 't1' });
  assert.equal(store.isPersistent(), false);
  assert.equal(store.add('В памяти').title, 'В памяти');
  assert.equal(store.toggle('t1').completed, true);
  assert.equal(store.remove('t1').title, 'В памяти');
  assert.deepEqual(store.all(), []);
});

test('ошибка при сохранении не ломает список', () => {
  const storage = memoryStorage();
  storage.setItem = () => { throw new Error('Квота превышена'); };
  const store = createStore({ storage, generateId: () => 't1' });
  assert.equal(store.isPersistent(), true);
  assert.equal(store.add('A').title, 'A');
  assert.equal(store.isPersistent(), false);
  assert.deepEqual(titles(store), ['A']);
});

test('без хранилища список работает в памяти', () => {
  const store = createStore({ storage: null, generateId: () => 't1' });
  assert.equal(store.isPersistent(), false);
  assert.equal(store.add('A').title, 'A');
  assert.deepEqual(titles(store), ['A']);
});

test('reload подхватывает задачи, сохранённые из другой вкладки', () => {
  const storage = memoryStorage();
  let next = 0;
  const generateId = () => 't' + ++next;
  const here = createStore({ storage, generateId });
  const otherTab = createStore({ storage, generateId });
  otherTab.add('Из другой вкладки');
  assert.deepEqual(here.all(), []);
  here.reload();
  assert.deepEqual(titles(here), ['Из другой вкладки']);
});
