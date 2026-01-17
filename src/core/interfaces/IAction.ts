import { ActionResult, ParameterSchema } from '../../types/index.js';

/**
 * Интерфейс действия, которое может выполнить агент
 */
export interface IAction {
  /** Уникальное имя действия */
  name: string;
  
  /** Описание для LLM (что делает это действие) */
  description: string;
  
  /** JSON Schema параметров */
  parameters: ParameterSchema;
  
  /** Требует ли подтверждения пользователя */
  dangerous: boolean;
  
  /** Ключевые слова для определения опасности */
  dangerKeywords?: string[];
  
  /** Выполнить действие */
  execute(params: Record<string, any>): Promise<ActionResult>;
}
