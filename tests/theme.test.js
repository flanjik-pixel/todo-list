const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScript } = require('./helpers/load-browser-script.js');
const { memoryStorage } = require('./helpers/memory-storage.js');

const { THEME_KEY, resolveTheme, nextTheme, readStoredTheme, saveTheme } = loadBrowserScript(
  'js/theme.js',
  'TodoTheme'
);

const throwingStorage = {
  getItem: () => {
    throw new Error('Доступ запрещён');
  },
  setItem: () => {
    throw new Error('Доступ запрещён');
  },
};

test('без сохранённого выбора действует тема системы', () => {
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme(null, false), 'light');
});

test('сохранённый выбор важнее темы системы', () => {
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});

test('испорченное сохранённое значение игнорируется', () => {
  assert.equal(resolveTheme('мусор', true), 'dark');
  assert.equal(resolveTheme('мусор', false), 'light');
});

test('nextTheme переключает на противоположную тему', () => {
  assert.equal(nextTheme('light'), 'dark');
  assert.equal(nextTheme('dark'), 'light');
});

test('readStoredTheme читает сохранённую тему', () => {
  assert.equal(readStoredTheme(memoryStorage({ [THEME_KEY]: 'dark' })), 'dark');
  assert.equal(readStoredTheme(memoryStorage({ [THEME_KEY]: 'light' })), 'light');
});

test('readStoredTheme: пусто или мусор → null', () => {
  assert.equal(readStoredTheme(memoryStorage()), null);
  assert.equal(readStoredTheme(memoryStorage({ [THEME_KEY]: 'мусор' })), null);
});

test('readStoredTheme: нет хранилища или оно бросает ошибки → null', () => {
  assert.equal(readStoredTheme(null), null);
  assert.equal(readStoredTheme(throwingStorage), null);
});

test('saveTheme сохраняет выбор под своим ключом', () => {
  const storage = memoryStorage();
  saveTheme(storage, 'dark');
  assert.deepEqual(storage.dump(), { [THEME_KEY]: 'dark' });
});

test('saveTheme не бросает ошибку, если сохранить нельзя', () => {
  assert.doesNotThrow(() => saveTheme(null, 'dark'));
  assert.doesNotThrow(() => saveTheme(throwingStorage, 'dark'));
});
