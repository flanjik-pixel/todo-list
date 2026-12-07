'use strict';

// Браузерные скрипты кладут свой API в globalThis; здесь они загружаются как есть.
const path = require('node:path');

function loadBrowserScript(relativePath, globalName) {
  delete globalThis[globalName];
  require(path.resolve(__dirname, '..', '..', relativePath));
  return globalThis[globalName];
}

module.exports = { loadBrowserScript };
