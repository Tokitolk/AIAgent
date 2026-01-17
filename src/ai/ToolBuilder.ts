import { IAction } from '../core/interfaces/IAction.js';

export interface Tool {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, any>;
    required: string[];
  };
}

/**
 * Конвертация IAction в формат tools для Claude API
 */
export function actionsToTools(actions: IAction[]): Tool[] {
  const tools: Tool[] = actions.map(action => ({
    name: action.name,
    description: action.description,
    input_schema: {
      type: 'object' as const,
      properties: action.parameters.properties,
      required: action.parameters.required,
    },
  }));
  
  // Добавляем служебные инструменты
  tools.push({
    name: 'ask_user',
    description: 'Задать вопрос пользователю, если нужна дополнительная информация (логин, пароль, уточнение выбора)',
    input_schema: {
      type: 'object',
      properties: {
        question: {
          type: 'string',
          description: 'Вопрос для пользователя',
        },
      },
      required: ['question'],
    },
  });
  
  tools.push({
    name: 'task_complete',
    description: 'Отметить задачу как выполненную. Вызывай когда задача полностью завершена.',
    input_schema: {
      type: 'object',
      properties: {
        summary: {
          type: 'string',
          description: 'Краткое описание что было сделано и результат',
        },
      },
      required: ['summary'],
    },
  });
  
  return tools;
}
