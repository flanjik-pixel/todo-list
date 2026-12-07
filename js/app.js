'use strict';

// Связывает хранилище задач со страницей: отрисовка, действия, тема.
(function () {
  const Tasks = window.TodoTasks;
  const TASK_FORMS = ['задача', 'задачи', 'задач'];
  const EXIT_MS = 220;
  const HINT_MS = 3000;
  const TOAST_MS = 6000;

  let storage = null;
  try {
    storage = window.localStorage;
  } catch (error) {
    storage = null;
  }

  const store = TodoStore.createStore({ storage: storage });
  const state = { filter: 'all' };
  let enteringIds = [];
  let hintTimer = 0;
  let toastTimer = 0;
  let toastHideTimer = 0;

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function byId(id) {
    return document.getElementById(id);
  }

  const els = {
    status: byId('status'),
    composer: byId('composer'),
    input: byId('new-task'),
    hint: byId('composer-hint'),
    filters: byId('filters'),
    list: byId('task-list'),
    empty: byId('empty'),
    footer: byId('footer'),
    clearButton: byId('clear-completed'),
    notice: byId('storage-notice'),
    announcer: byId('announcer'),
    toast: byId('toast'),
    toastText: byId('toast-text'),
    undoButton: byId('toast-undo'),
    themeToggle: byId('theme-toggle'),
    themeColor: byId('theme-color'),
  };
  els.filterButtons = Array.prototype.slice.call(els.filters.querySelectorAll('.filter'));
  const template = byId('task-template');

  // --- Мелочи ---

  function afterMotion(callback) {
    if (reduceMotion.matches) callback();
    else window.setTimeout(callback, EXIT_MS);
  }

  function announce(message) {
    els.announcer.textContent = message;
  }

  // На телефоне программный фокус в поле ввода раскрывает клавиатуру — не мешаем.
  function quietlyFocus(element) {
    if (finePointer) element.focus({ preventScroll: true });
  }

  // --- Отрисовка ---

  function buildRow(task) {
    const li = template.content.firstElementChild.cloneNode(true);
    li.dataset.id = task.id;
    li.classList.toggle('is-done', task.completed);
    li.querySelector('.task-check').checked = task.completed;
    li.querySelector('.task-title').textContent = task.title;
    li.querySelector('.task-delete').setAttribute('aria-label', 'Удалить задачу «' + task.title + '»');
    if (enteringIds.indexOf(task.id) !== -1) li.classList.add('is-entering');
    return li;
  }

  function renderAll() {
    const visible = Tasks.filterTasks(store.all(), state.filter);
    const fragment = document.createDocumentFragment();
    visible.forEach((task) => fragment.appendChild(buildRow(task)));
    els.list.textContent = '';
    els.list.appendChild(fragment);
    syncMeta();
  }

  // Всё, что зависит от списка: статус, фильтры, подсказки, кнопки.
  function syncMeta() {
    const tasks = store.all();
    const visible = Tasks.filterTasks(tasks, state.filter);
    const completed = tasks.filter((task) => task.completed).length;
    if (tasks.length === 0) state.filter = 'all';
    const emptyText =
      tasks.length === 0 || visible.length > 0 ? '' : Tasks.filterEmptyText(state.filter);

    els.status.textContent = Tasks.statusText(tasks);
    els.filters.hidden = tasks.length === 0;
    els.filterButtons.forEach((button) => {
      const active = button.dataset.filter === state.filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    els.list.hidden = visible.length === 0;
    els.empty.textContent = emptyText;
    els.empty.hidden = emptyText === '';
    els.footer.hidden = completed === 0;
    els.clearButton.textContent = 'Удалить выполненные (' + completed + ')';
    els.notice.hidden = store.isPersistent();
  }

  // --- Действия ---

  function hideHint() {
    window.clearTimeout(hintTimer);
    els.hint.hidden = true;
  }

  function addTask(event) {
    event.preventDefault();
    const task = store.add(els.input.value);
    if (!task) {
      hideHint();
      els.hint.hidden = false;
      hintTimer = window.setTimeout(hideHint, HINT_MS);
      announce('Введите название задачи');
      els.input.focus();
      return;
    }
    hideHint();
    els.input.value = '';
    state.filter = 'all';
    enteringIds = [task.id];
    renderAll();
    enteringIds = [];
    els.input.focus();
    announce('Задача добавлена');
  }

  function toggleTask(event) {
    const check = event.target.closest('.task-check');
    if (!check) return;
    const li = check.closest('.task');
    const task = store.toggle(li.dataset.id);
    if (!task) {
      check.checked = !check.checked;
      return;
    }
    const stillVisible =
      state.filter === 'all' || (state.filter === 'active') === !task.completed;
    if (stillVisible) {
      li.classList.toggle('is-done', task.completed);
    } else {
      // Под фильтром задача из списка уходит.
      li.classList.add('is-leaving');
      afterMotion(renderAll);
    }
    syncMeta();
    announce(task.completed ? 'Задача отмечена выполненной' : 'Задача снова в работе');
  }

  function neighborId(li) {
    let node = li.nextElementSibling;
    while (node && node.dataset.leaving) node = node.nextElementSibling;
    if (!node) {
      node = li.previousElementSibling;
      while (node && node.dataset.leaving) node = node.previousElementSibling;
    }
    return node ? node.dataset.id : null;
  }

  function focusRow(id) {
    const rows = els.list.children;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].dataset.id === id && !rows[i].dataset.leaving) {
        rows[i].querySelector('.task-delete').focus({ preventScroll: true });
        return;
      }
    }
    quietlyFocus(els.input);
  }

  function deleteTask(event) {
    const button = event.target.closest('.task-delete');
    if (!button) return;
    const li = button.closest('.task');
    if (li.dataset.leaving) return;
    const focusId = neighborId(li);
    if (!store.remove(li.dataset.id)) return;
    // Список уже без задачи; строка остаётся на экране, пока схлопывается.
    li.dataset.leaving = '1';
    li.classList.add('is-leaving');
    afterMotion(() => li.remove());
    syncMeta();
    focusRow(focusId);
    showToast('Задача удалена');
    announce('Задача удалена');
  }

  function clearCompleted() {
    const removed = store.clearCompleted();
    if (removed.length === 0) return;
    renderAll();
    quietlyFocus(els.input);
    showToast('Удалено задач: ' + removed.length);
    announce('Удалено задач: ' + removed.length);
  }

  function undo() {
    const restored = store.restore();
    if (restored.length === 0) return;
    hideToast();
    const anyHidden = restored.some(
      (task) => Tasks.filterTasks([task], state.filter).length === 0
    );
    if (anyHidden) state.filter = 'all';
    enteringIds = restored.map((task) => task.id);
    renderAll();
    enteringIds = [];
    announce(restored.length === 1 ? 'Задача возвращена' : 'Задачи возвращены');
  }

  function chooseFilter(event) {
    const button = event.target.closest('.filter');
    if (!button) return;
    state.filter = Tasks.normalizeFilter(button.dataset.filter);
    renderAll();
  }

  function onStorage(event) {
    if (event.key !== null && event.key !== TodoStore.STORAGE_KEY) return;
    store.reload();
    renderAll();
  }

  function onKeydown(event) {
    if (event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
    if (event.key.toLowerCase() !== 'z') return;
    const tag = event.target.tagName;
    const editing = tag === 'INPUT' || tag === 'TEXTAREA' || event.target.isContentEditable;
    if (editing || els.toast.hidden) return;
    event.preventDefault();
    undo();
  }

  // --- Сообщение об удалении ---

  function hideToast() {
    window.clearTimeout(toastTimer);
    els.toast.classList.remove('is-visible');
    window.clearTimeout(toastHideTimer);
    toastHideTimer = window.setTimeout(() => {
      els.toast.hidden = true;
    }, reduceMotion.matches ? 0 : EXIT_MS);
  }

  function showToast(message) {
    els.toastText.textContent = message;
    window.clearTimeout(toastTimer);
    window.clearTimeout(toastHideTimer);
    els.toast.hidden = false;
    els.toast.classList.remove('is-visible');
    // Пересчёт стилей, чтобы появление всегда проигрывалось, даже если класс только что сняли.
    void els.toast.offsetWidth;
    els.toast.classList.add('is-visible');
    toastTimer = window.setTimeout(hideToast, TOAST_MS);
  }

  // --- Тема ---

  function currentTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    els.themeToggle.setAttribute(
      'aria-label',
      theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'
    );
    els.themeColor.setAttribute(
      'content',
      getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()
    );
  }

  function toggleTheme() {
    const theme = TodoTheme.nextTheme(currentTheme());
    applyTheme(theme);
    TodoTheme.saveTheme(storage, theme);
    announce(theme === 'dark' ? 'Тёмная тема' : 'Светлая тема');
  }

  function onSystemThemeChange() {
    if (TodoTheme.readStoredTheme(storage) === null) {
      applyTheme(systemDark.matches ? 'dark' : 'light');
    }
  }

  // --- Запуск ---

  applyTheme(currentTheme());
  els.composer.addEventListener('submit', addTask);
  els.input.addEventListener('input', hideHint);
  els.list.addEventListener('change', toggleTask);
  els.list.addEventListener('click', deleteTask);
  els.filters.addEventListener('click', chooseFilter);
  els.clearButton.addEventListener('click', clearCompleted);
  els.undoButton.addEventListener('click', undo);
  els.themeToggle.addEventListener('click', toggleTheme);
  els.toast.addEventListener('mouseenter', () => window.clearTimeout(toastTimer));
  els.toast.addEventListener('mouseleave', () => {
    if (!els.toast.hidden) toastTimer = window.setTimeout(hideToast, TOAST_MS);
  });
  els.toast.addEventListener('focusin', () => window.clearTimeout(toastTimer));
  els.toast.addEventListener('focusout', () => {
    if (!els.toast.hidden) toastTimer = window.setTimeout(hideToast, TOAST_MS);
  });
  if (typeof systemDark.addEventListener === 'function') {
    systemDark.addEventListener('change', onSystemThemeChange);
  }
  window.addEventListener('storage', onStorage);
  document.addEventListener('keydown', onKeydown);

  renderAll();
  if (finePointer) els.input.focus();
})();
