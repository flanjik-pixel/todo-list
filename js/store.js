'use strict';

// Список задач и его сохранение. Скрипт кладёт свой API в globalThis.TodoStore,
// поэтому одинаково работает в браузере и в тестах Node без сборки.
(function () {
  const STORAGE_KEY = 'spisok-zadach:tasks';
  const MAX_TITLE_LENGTH = 200;

  function defaultId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function isValidTask(item) {
    return (
      item !== null &&
      typeof item === 'object' &&
      typeof item.id === 'string' &&
      item.id.length > 0 &&
      typeof item.title === 'string' &&
      typeof item.completed === 'boolean'
    );
  }

  function copyTask(task) {
    return { id: task.id, title: task.title, completed: task.completed };
  }

  // storage — объект с методами getItem/setItem (в браузере это localStorage).
  function createStore(options) {
    const settings = options || {};
    const storage = settings.storage || null;
    const key = settings.key || STORAGE_KEY;
    const generateId = settings.generateId || defaultId;

    let tasks = [];
    let lastRemoved = [];
    let persistent = read();

    // Возвращает false, только если само хранилище недоступно.
    function read() {
      if (!storage) return false;
      let raw;
      try {
        raw = storage.getItem(key);
      } catch (error) {
        return false;
      }
      if (!raw) return true;
      try {
        const data = JSON.parse(raw);
        tasks = Array.isArray(data) ? data.filter(isValidTask).map(copyTask) : [];
      } catch (error) {
        tasks = [];
      }
      return true;
    }

    function save() {
      if (!storage) return;
      try {
        storage.setItem(key, JSON.stringify(tasks));
      } catch (error) {
        persistent = false;
      }
    }

    function indexOf(id) {
      return tasks.findIndex((task) => task.id === id);
    }

    function all() {
      return tasks.map(copyTask);
    }

    function counts() {
      const completed = tasks.filter((task) => task.completed).length;
      return { total: tasks.length, active: tasks.length - completed, completed: completed };
    }

    // Новая задача встаёт наверх: её сразу видно под строкой ввода.
    function add(title) {
      if (typeof title !== 'string') return null;
      const clean = title.trim().slice(0, MAX_TITLE_LENGTH);
      if (!clean) return null;
      const task = { id: String(generateId()), title: clean, completed: false };
      tasks.unshift(task);
      save();
      return copyTask(task);
    }

    function toggle(id) {
      const index = indexOf(id);
      if (index === -1) return null;
      tasks[index].completed = !tasks[index].completed;
      save();
      return copyTask(tasks[index]);
    }

    // Запоминаем соседа сверху, чтобы вернуть задачу на её место,
    // даже если список с тех пор изменился.
    function remove(id) {
      const index = indexOf(id);
      if (index === -1) return null;
      const beforeId = index > 0 ? tasks[index - 1].id : null;
      const task = tasks.splice(index, 1)[0];
      lastRemoved = [{ task: task, index: index, beforeId: beforeId }];
      save();
      return copyTask(task);
    }

    function clearCompleted() {
      const removed = [];
      const kept = [];
      tasks.forEach((task, index) => {
        if (!task.completed) {
          kept.push(task);
          return;
        }
        const beforeId = index > 0 ? tasks[index - 1].id : null;
        removed.push({ task: task, index: index, beforeId: beforeId });
      });
      if (removed.length === 0) return [];
      tasks = kept;
      lastRemoved = removed;
      save();
      return removed.map((entry) => copyTask(entry.task));
    }

    // Возвращает удалённое последним на прежние места; второй раз подряд нельзя.
    function restore() {
      if (lastRemoved.length === 0) return [];
      const entries = lastRemoved.slice().sort((a, b) => a.index - b.index);
      lastRemoved = [];
      entries.forEach((entry) => {
        let at = 0;
        if (entry.beforeId !== null) {
          const after = indexOf(entry.beforeId);
          at = after === -1 ? Math.min(entry.index, tasks.length) : after + 1;
        }
        tasks.splice(at, 0, entry.task);
      });
      save();
      return entries.map((entry) => copyTask(entry.task));
    }

    function reload() {
      tasks = [];
      persistent = read();
    }

    function isPersistent() {
      return persistent;
    }

    return {
      all: all,
      counts: counts,
      add: add,
      toggle: toggle,
      remove: remove,
      clearCompleted: clearCompleted,
      restore: restore,
      reload: reload,
      isPersistent: isPersistent,
    };
  }

  globalThis.TodoStore = {
    STORAGE_KEY: STORAGE_KEY,
    MAX_TITLE_LENGTH: MAX_TITLE_LENGTH,
    createStore: createStore,
  };
})();
