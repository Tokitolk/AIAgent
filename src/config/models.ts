/**
 * Конфигурация моделей для мультиагентной системы
 * Разные модели для разных задач = экономия токенов
 */

export interface ModelConfig {
  provider: string;
  model: string;
  maxTokens: number;
  description: string;
}

export interface ModelsConfig {
  // Основная модель для принятия решений
  main: ModelConfig;
  // Лёгкая модель для суммаризации
  summarizer: ModelConfig;
  // Лёгкая модель для Security Layer
  security: ModelConfig;
}

// Дефолтные конфигурации для разных провайдеров
export const MODEL_PRESETS: Record<string, ModelsConfig> = {
  openrouter: {
    main: {
      provider: 'openrouter',
      model: 'google/gemini-2.0-flash-001',
      maxTokens: 1024,
      description: 'Основная модель для принятия решений',
    },
    summarizer: {
      provider: 'openrouter',
      model: 'google/gemini-2.0-flash-001',
      maxTokens: 256,
      description: 'Лёгкая модель для суммаризации',
    },
    security: {
      provider: 'openrouter',
      model: 'google/gemini-2.0-flash-001',
      maxTokens: 128,
      description: 'Лёгкая модель для проверки безопасности',
    },
  },
  zai: {
    main: {
      provider: 'zai',
      model: 'glm-4.7',
      maxTokens: 1024,
      description: 'Основная модель',
    },
    summarizer: {
      provider: 'zai',
      model: 'glm-4.5-flash', // Бесплатная легкая
      maxTokens: 256,
      description: 'Лёгкая модель для суммаризации',
    },
    security: {
      provider: 'zai',
      model: 'glm-4.5-flash',
      maxTokens: 128,
      description: 'Лёгкая модель для проверки безопасности',
    },
  },
  anthropic: {
    main: {
      provider: 'anthropic',
      model: 'claude-sonnet-4-20250514',
      maxTokens: 1024,
      description: 'Основная модель',
    },
    summarizer: {
      provider: 'anthropic',
      model: 'claude-3-haiku-20240307',
      maxTokens: 256,
      description: 'Лёгкая модель для суммаризации',
    },
    security: {
      provider: 'anthropic',
      model: 'claude-3-haiku-20240307',
      maxTokens: 128,
      description: 'Лёгкая модель для проверки безопасности',
    },
  },
};

/**
 * Получить конфигурацию моделей для провайдера
 */
export function getModelsConfig(provider: string): ModelsConfig {
  return MODEL_PRESETS[provider] || MODEL_PRESETS.openrouter;
}
