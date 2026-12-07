'use strict';

// Выбор темы оформления. Скрипт кладёт свой API в globalThis.TodoTheme,
// поэтому одинаково работает в браузере и в тестах Node без сборки.
(function () {
  const THEME_KEY = 'spisok-zadach:theme';

  function normalize(theme) {
    return theme === 'light' || theme === 'dark' ? theme : null;
  }

  // Сохранённый выбор важнее системной темы; всё лишнее игнорируем.
  function resolveTheme(stored, systemDark) {
    return normalize(stored) || (systemDark ? 'dark' : 'light');
  }

  function nextTheme(theme) {
    return theme === 'dark' ? 'light' : 'dark';
  }

  function readStoredTheme(storage) {
    if (!storage) return null;
    try {
      return normalize(storage.getItem(THEME_KEY));
    } catch (error) {
      return null;
    }
  }

  function saveTheme(storage, theme) {
    if (!storage) return;
    try {
      storage.setItem(THEME_KEY, theme);
    } catch (error) {
      // Без сохранения тема просто вернётся к системной после перезагрузки.
    }
  }

  globalThis.TodoTheme = {
    THEME_KEY: THEME_KEY,
    resolveTheme: resolveTheme,
    nextTheme: nextTheme,
    readStoredTheme: readStoredTheme,
    saveTheme: saveTheme,
  };
})();
