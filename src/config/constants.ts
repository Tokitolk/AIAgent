/**
 * Константы конфигурации AI провайдеров
 * Единственный источник правды для всех настроек провайдеров
 */

// Типы провайдеров
export const AI_PROVIDERS = ['anthropic', 'openrouter', 'openai', 'zai'] as const;
export type AIProvider = typeof AI_PROVIDERS[number];

// Провайдеры, использующие нативный SDK (не OpenAI-совместимый)
export const NATIVE_SDK_PROVIDERS: AIProvider[] = ['anthropic'];

/**
 * Проверить, использует ли провайдер нативный SDK
 */
export function usesNativeSDK(provider: AIProvider): boolean {
  return NATIVE_SDK_PROVIDERS.includes(provider);
}

// Base URLs для каждого провайдера
export const PROVIDER_BASE_URLS: Record<AIProvider, string> = {
  anthropic: 'https://api.anthropic.com', 
  openrouter: 'https://openrouter.ai/api/v1',
  openai: 'https://api.openai.com/v1',
  zai: 'https://api.z.ai/api/paas/v4',
};

// Модели по умолчанию для каждого провайдера
export const DEFAULT_MODELS: Record<AIProvider, string> = {
  anthropic: 'claude-sonnet-4-20250514',
  openrouter: 'anthropic/claude-3.5-sonnet',
  openai: 'gpt-4o',
  zai: 'glm-4.7',
};

// Провайдер по умолчанию
export const DEFAULT_PROVIDER: AIProvider = 'openrouter';

// Валидация API ключей (regex паттерны)
export const API_KEY_PATTERNS: Partial<Record<AIProvider, RegExp>> = {
  anthropic: /^sk-ant-/,
};

/**
 * Проверить, является ли строка валидным провайдером
 */
export function isValidProvider(value: string): value is AIProvider {
  return AI_PROVIDERS.includes(value as AIProvider);
}

/**
 * Получить базовый URL для провайдера
 */
export function getBaseUrl(provider: AIProvider, customUrl?: string): string {
  return customUrl || PROVIDER_BASE_URLS[provider];
}

/**
 * Получить модель по умолчанию для провайдера
 */
export function getDefaultModel(provider: AIProvider): string {
  return DEFAULT_MODELS[provider];
}

/**
 * Проверить формат API ключа
 */
export function validateApiKeyFormat(provider: AIProvider, apiKey: string): boolean {
  const pattern = API_KEY_PATTERNS[provider];
  if (!pattern) return true; // Нет паттерна = любой ключ валиден
  return pattern.test(apiKey);
}

/**
 * Получить список провайдеров как строку для сообщений об ошибках
 */
export function getProvidersListString(): string {
  return AI_PROVIDERS.join(', ');
}
