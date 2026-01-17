import type { AIProvider } from '../config/constants.js';

export type { AIProvider } from '../config/constants.js';

/**
 * Результат выполнения действия
 */
export interface ActionResult {
  success: boolean;
  data?: any;
  error?: string;
  screenshot?: string; 
}

/**
 * Состояние среды для передачи в LLM
 */
export interface EnvironmentState {
  /** Краткое описание текущего состояния */
  summary: string;
  
  /** URL или идентификатор текущего "места" */
  location: string;
  
  /** Интерактивные элементы с ID */
  elements: InteractiveElement[];
  
  /** Дополнительные данные */
  metadata?: Record<string, any>;
}

/**
 * Интерактивный элемент (кнопка, ссылка, поле ввода)
 */
export interface InteractiveElement {
  /** Уникальный ID для этой сессии */
  id: number;
  
  /** Тип элемента */
  type: 'link' | 'button' | 'input' | 'select' | 'textarea' | 'checkbox' | 'radio' | 'other';
  
  /** Текст/label элемента */
  text: string;
  
  /** Placeholder для input */
  placeholder?: string;
  
  /** Текущее значение (для input) */
  value?: string;
  
  /** Доступен ли для взаимодействия */
  enabled: boolean;
  
  /** Внутренний селектор (не передаётся в LLM) */
  selector: string;
}

/**
 * Схема параметра действия
 */
export interface ParameterSchema {
  type: 'object';
  properties: Record<string, {
    type: string;
    description: string;
    enum?: string[];
  }>;
  required: string[];
}

/**
 * Сообщение в истории
 */
export interface Message {
  role: 'user' | 'assistant';
  content: string | MessageContent[];
}

export interface MessageContent {
  type: 'text' | 'tool_use' | 'tool_result';
  text?: string;
  id?: string;
  name?: string;
  input?: any;
  tool_use_id?: string;
  content?: string;
  is_error?: boolean;
}

/**
 * Вызов инструмента от LLM
 */
export interface ToolCall {
  id: string;
  name: string;
  params: Record<string, any>;
}

/**
 * Ответ от AI
 */
export interface AIResponse {
  /** Текстовый ответ (мысли агента) */
  text?: string;
  
  /** Вызов инструмента */
  toolCall?: ToolCall;
  
  /** Задача завершена */
  done: boolean;
  
  /** Итоговое сообщение при завершении */
  summary?: string;
}

/**
 * Конфигурация агента
 */
export interface AgentConfig {
  /** AI провайдер */
  provider: AIProvider;
  
  /** API ключ */
  apiKey: string;
  
  /** Модель */
  model: string;
  
  /** Base URL (для альтернативных эндпоинтов) */
  baseUrl?: string;
  
  /** Максимум шагов на одну задачу */
  maxSteps: number;
  
  /** Путь для persistent данных */
  userDataDir: string;
  
  /** Headless режим (false = видимый браузер) */
  headless: boolean;
}

/**
 * Конфигурация AI клиента
 */
export interface AIClientConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
}
