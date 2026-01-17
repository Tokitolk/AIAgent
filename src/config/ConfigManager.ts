import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath } from 'url';
import { 
  AIProvider, 
  DEFAULT_MODELS, 
  DEFAULT_PROVIDER, 
  isValidProvider, 
  validateApiKeyFormat,
  getProvidersListString 
} from './constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface AppConfig {
  // AI Provider
  aiProvider: AIProvider;
  aiApiKey: string;
  aiModel: string;
  aiBaseUrl?: string;
  
  // Agent
  maxSteps: number;
  
  // Browser
  headless: boolean;
  userDataDir: string;
  
  // Logging
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  logFile?: string;
}

/**
 * Менеджер конфигурации
 * Загружает и валидирует настройки из environment variables
 */
export class ConfigManager {
  private config: AppConfig | null = null;
  
  /**
   * Загрузить и провалидировать конфигурацию
   */
  load(): AppConfig {
    const errors: string[] = [];
    
    // Определяем провайдера
    const providerEnv = process.env.AI_PROVIDER?.toLowerCase() || DEFAULT_PROVIDER;
    let provider: AIProvider;
    
    if (isValidProvider(providerEnv)) {
      provider = providerEnv;
    } else {
      errors.push(`AI_PROVIDER должен быть: ${getProvidersListString()} (получено: ${providerEnv})`);
      provider = DEFAULT_PROVIDER;
    }
    
    // Проверяем API ключ
    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) {
      errors.push('AI_API_KEY не установлен');
    }
    
    // Валидация формата ключа
    if (apiKey && !validateApiKeyFormat(provider, apiKey)) {
      errors.push(`Неверный формат API ключа для провайдера ${provider}`);
    }
    
    // Если есть критические ошибки - выбрасываем
    if (errors.length > 0) {
      throw new ConfigError(errors);
    }
    
    // Путь для данных пользователя
    const userDataDir = process.env.USER_DATA_DIR || 
      path.join(__dirname, '..', '..', 'user-data');
    
    // Создаём папку если не существует
    if (!fs.existsSync(userDataDir)) {
      fs.mkdirSync(userDataDir, { recursive: true });
    }
    
    this.config = {
      aiProvider: provider,
      aiApiKey: apiKey!,
      aiModel: process.env.AI_MODEL || DEFAULT_MODELS[provider],
      aiBaseUrl: process.env.AI_BASE_URL,
      maxSteps: parseInt(process.env.MAX_STEPS || '50', 10),
      headless: process.env.HEADLESS === 'true',
      userDataDir,
      logLevel: (process.env.LOG_LEVEL as AppConfig['logLevel']) || 'info',
      logFile: process.env.LOG_FILE,
    };
    
    return this.config;
  }
  
  /**
   * Получить текущую конфигурацию
   */
  get(): AppConfig {
    if (!this.config) {
      throw new Error('Конфигурация не загружена. Вызовите load() сначала.');
    }
    return this.config;
  }
  
  /**
   * Вывести конфигурацию (без секретов)
   */
  toString(): string {
    if (!this.config) return 'Не загружена';
    
    return JSON.stringify({
      ...this.config,
      aiApiKey: '***hidden***',
    }, null, 2);
  }
}

export class ConfigError extends Error {
  constructor(public errors: string[]) {
    super('Ошибки конфигурации:\n' + errors.map(e => `  - ${e}`).join('\n'));
    this.name = 'ConfigError';
  }
}

export const configManager = new ConfigManager();
