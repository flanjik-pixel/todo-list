'use strict';

// Тексты и фильтрация списка. Скрипт кладёт свой API в globalThis.TodoTasks,
// поэтому одинаково работает в браузере и в тестах Node без сборки.
(function () {
  const FILTERS = ['all', 'active', 'completed'];

  // Русское склонение: forms — [1 задача, 2 задачи, 5 задач].
  function pluralize(count, forms) {
    const n = Math.abs(count) % 100;
    const last = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (last === 1) return forms[0];
    if (last >= 2 && last <= 4) return forms[1];
    return forms[2];
  }

  function normalizeFilter(filter) {
    return FILTERS.indexOf(filter) === -1 ? 'all' : filter;
  }

  function filterTasks(tasks, filter) {
    const mode = normalizeFilter(filter);
    if (mode === 'active') return tasks.filter((task) => !task.completed);
    if (mode === 'completed') return tasks.filter((task) => task.completed);
    return tasks.slice();
  }

  function filterEmptyText(filter) {
    const mode = normalizeFilter(filter);
    if (mode === 'active') return 'Все задачи выполнены.';
    if (mode === 'completed') return 'Выполненных задач пока нет.';
    return '';
  }

  // «Выполнено N из M» читается естественно с любым числом, без склонения.
  function statusText(tasks) {
    if (tasks.length === 0) return 'Пока задач нет. Добавьте первую.';
    const done = tasks.filter((task) => task.completed).length;
    return 'Выполнено ' + done + ' из ' + tasks.length;
  }

  globalThis.TodoTasks = {
    FILTERS: FILTERS,
    pluralize: pluralize,
    normalizeFilter: normalizeFilter,
    filterTasks: filterTasks,
    filterEmptyText: filterEmptyText,
    statusText: statusText,
  };
})();
