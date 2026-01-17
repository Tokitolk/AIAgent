import 'dotenv/config';

import { Agent } from './core/Agent.js';
import { BrowserEnvironment } from './environments/browser/BrowserEnvironment.js';
import { CLI } from './cli/CLI.js';
import { configManager, ConfigError } from './config/ConfigManager.js';
import { logger } from './utils/logger.js';
import { AgentConfig } from './types/index.js';

async function main() {
  const cli = new CLI();

  let appConfig;
  try {
    appConfig = configManager.load();
    logger.info('Конфигурация загружена', { provider: appConfig.aiProvider, model: appConfig.aiModel });
    logger.debug('Config', { config: configManager.toString() });
  } catch (error) {
    if (error instanceof ConfigError) {
      cli.error(error.message);
      cli.log('\nСоздайте файл .env:');
      cli.log('  AI_PROVIDER=openrouter');
      cli.log('  AI_API_KEY=your-api-key');
      cli.log('  AI_MODEL=anthropic/claude-3.5-sonnet');
    } else {
      cli.error(`Ошибка конфигурации: ${error}`);
    }
    process.exit(1);
  }
  
  // 1. Создаём конфиг агента
  const agentConfig: AgentConfig = {
    provider: appConfig.aiProvider,
    apiKey: appConfig.aiApiKey,
    model: appConfig.aiModel,
    baseUrl: appConfig.aiBaseUrl,
    maxSteps: appConfig.maxSteps,
    userDataDir: appConfig.userDataDir,
    headless: appConfig.headless,
  };
  
  // 2. Создаём среду браузера
  const browserEnv = new BrowserEnvironment({
    headless: agentConfig.headless,
    userDataDir: agentConfig.userDataDir,
  });
  
  // 3. Создаём агента с колбэками для CLI
  const agent = new Agent(browserEnv, agentConfig, {
    onThinking: (text) => {},
    onAction: (action, params) => {},
    onAskUser: async (question) => {
      return cli.askUser(question);
    },
    onSecurityCheck: async (action, reason) => {
      return cli.confirm(`Разрешить "${action}"? (${reason})`);
    },
  });
  
  try {
    logger.info('Запуск браузера...');
    await agent.start();
    
    cli.showWelcome();
    
    while (true) {
      const task = await cli.askTask();
      
      if (task === null) {
        logger.info('Завершение работы по запросу пользователя');
        cli.log('\n👋 До свидания!');
        break;
      }
      
      try {
        const result = await agent.executeTask(task);
        
        if (result.success) {
          cli.success(`Результат: ${result.summary}`);
        } else {
          cli.error(`Не удалось: ${result.summary}`);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        logger.error('Ошибка выполнения задачи', { error: msg });
        cli.error(`Ошибка: ${msg}`);
      }
      
      cli.log('');
    }
    
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    logger.error('Критическая ошибка', { error: msg });
    cli.error(`Критическая ошибка: ${msg}`);
  } finally {
    await agent.stop();
    cli.close();
  }
}

main().catch((error) => {
  logger.error('Необработанная ошибка', { error });
  process.exit(1);
});
