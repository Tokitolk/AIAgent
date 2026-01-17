import { EnvironmentState, ActionResult } from '../../types/index.js';
import { IAction } from './IAction.js';

/**
 * Интерфейс среды, в которой работает агент
 * Используем интерфейс для добавления новых сред (браузер, 1С, десктоп и т.д.)
 */
export interface IEnvironment {
  /** Название среды */
  readonly name: string;
  
  /** Подключиться к среде */
  connect(): Promise<void>;
  
  /** Отключиться от среды */
  disconnect(): Promise<void>;
  
  /** Получить текущее состояние среды */
  getState(): Promise<EnvironmentState>;
  
  /** Получить список доступных действий */
  getActions(): IAction[];
  
  /** Выполнить действие по имени */
  execute(actionName: string, params: Record<string, any>): Promise<ActionResult>;
}
