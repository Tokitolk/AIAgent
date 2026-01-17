// Регистрация всех доступных сред

import { BrowserEnvironment } from './browser/BrowserEnvironment.js';

export const environments = {
  browser: BrowserEnvironment,
};

export * from './browser/index.js';
