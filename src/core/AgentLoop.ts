import { IEnvironment } from './interfaces/IEnvironment.js';
import { AIClient } from '../ai/AIClient.js';
import { SecurityLayer } from '../security/SecurityLayer.js';
import { ContextSummarizer } from '../ai/ContextSummarizer.js';
import { ContextOptimizer } from '../ai/ContextOptimizer.js';
import { MessageHistory } from './MessageHistory.js';
import { EnvironmentState, ActionResult, ToolCall, Message } from '../types/index.js';
import { logger } from '../utils/logger.js';

export interface LoopCallbacks {
  onThinking?: (text: string) => void;
  onAction?: (action: string, params: any) => void;
  onResult?: (result: ActionResult) => void;
  onAskUser?: (question: string) => Promise<string>;
  onSecurityCheck?: (action: string, reason: string) => Promise<boolean>;
}

/**
 * Главный цикл агента: думать → действовать → наблюдать
 * С оптимизацией токенов и суммаризацией контекста
 */
export class AgentLoop {
  private history: MessageHistory;
  private stepCount: number = 0;
  private contextSummary: string = '';
  private currentTask: string = '';
  
  // Суммаризация каждые N шагов
  private static SUMMARIZE_EVERY = 10;
  
  // Безопасные действия (без проверки Security, типа ускорение)
  private static SAFE_ACTIONS = new Set([
    'navigate', 'scroll', 'wait', 'screenshot', 'get_text', 'read_page'
  ]);
  
  constructor(
    private env: IEnvironment,
    private ai: AIClient,
    private security: SecurityLayer,
    private maxSteps: number = 50,
    private callbacks: LoopCallbacks = {},
    private summarizer?: ContextSummarizer
  ) {
    this.history = new MessageHistory();
  }
  
  /**
   * Запустить выполнение задачи
   */
  async run(task: string): Promise<{ success: boolean; summary: string }> {
    this.stepCount = 0;
    this.history.clear();
    this.contextSummary = '';
    this.currentTask = task;
    
    // Добавляем задачу как первое сообщение
    this.history.add({
      role: 'user',
      content: task
    });
    
    logger.info('🚀 Начинаю выполнение задачи...');
    
    while (this.stepCount < this.maxSteps) {
      this.stepCount++;
      logger.info(`--- Шаг ${this.stepCount} ---`);
      
      try {
        // Суммаризация каждые N шагов для экономии токенов
        if (this.summarizer && this.stepCount > 1 && this.stepCount % AgentLoop.SUMMARIZE_EVERY === 0) {
          await this.compressHistory();
        }
        
        // 1. Получить состояние среды
        const state = await this.env.getState();
        
        // 2. Получить доступные инструменты
        const tools = this.ai.buildTools(this.env.getActions());
        
        // 3. Оптимизированный промпт состояния
        const statePrompt = ContextOptimizer.createCompactStatePrompt(state, this.contextSummary);
        
        // 4. Спросить AI что делать
        const response = await this.ai.chat(
          this.history.getMessages(),
          tools,
          statePrompt
        );
        
        // 5. Обработать текстовый ответ (мысли)
        if (response.text) {
          logger.info(`💭 Мысли: ${response.text}`);
          this.callbacks.onThinking?.(response.text);
        }
        
        // 6. Если задача завершена
        if (response.done) {
          logger.info('✅ Задача завершена!');
          return { success: true, summary: response.summary || 'Задача выполнена' };
        }
        
        // 7. Если нужно выполнить действие
        if (response.toolCall) {
          const result = await this.executeAction(response.toolCall, state);
          
          this.history.addToolResult(
            response.toolCall.id,
            JSON.stringify(result),
            !result.success
          );
        }
        
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        logger.error(`❌ Ошибка: ${errorMessage}`);
        
        // Добавляем ошибку в контекст, чтобы агент мог адаптироваться
        this.history.add({
          role: 'user',
          content: `[Ошибка системы: ${errorMessage}. Попробуй другой подход.]`
        });
      }
    }
    
    logger.warn('⚠️ Достигнут лимит шагов');
    return { success: false, summary: 'Достигнут лимит шагов' };
  }
  
  /**
   * Выполнить действие с проверкой безопасности
   */
  private async executeAction(toolCall: ToolCall, state: EnvironmentState): Promise<ActionResult> {
    logger.info(`🔧 Действие: ${toolCall.name}`, { params: toolCall.params });
    this.callbacks.onAction?.(toolCall.name, toolCall.params);
    
    // Специальное действие: спросить пользователя
    if (toolCall.name === 'ask_user') {
      const question = toolCall.params.question as string;
      logger.info(`❓ Агент спрашивает: ${question}`);
      
      if (this.callbacks.onAskUser) {
        const answer = await this.callbacks.onAskUser(question);
        return { success: true, data: answer };
      }
      return { success: false, error: 'Нет обработчика для вопросов пользователю' };
    }
    
    // Специальное действие: завершить задачу
    if (toolCall.name === 'task_complete') {
      return { success: true, data: toolCall.params.summary };
    }
    
    // Проверка безопасности (ПРОПУСКАЕМ для безопасных действий, типа ускорение)
    if (!AgentLoop.SAFE_ACTIONS.has(toolCall.name)) {
      const securityCheck = await this.security.check(toolCall, state);
    
      if (!securityCheck.safe) {
        if (securityCheck.requiresConfirmation) {
          logger.warn(`⚠️ Требуется подтверждение: ${securityCheck.reason}`);
          
          if (this.callbacks.onSecurityCheck) {
            const confirmed = await this.callbacks.onSecurityCheck(
              toolCall.name,
              securityCheck.reason || 'Опасное действие'
            );
            
            if (!confirmed) {
              return { success: false, error: 'Действие отменено пользователем' };
            }
          } else {
            return { success: false, error: 'Действие заблокировано: ' + securityCheck.reason };
          }
        } else {
          return { success: false, error: 'Действие заблокировано: ' + securityCheck.reason };
        }
      }
    }
    
    // Выполняем действие в среде, от ии
    const result = await this.env.execute(toolCall.name, toolCall.params);
    
    if (result.success) {
      logger.info(`✓ Результат: ${result.data || 'OK'}`);
    } else {
      logger.error(`✗ Ошибка: ${result.error}`);
    }
    
    this.callbacks.onResult?.(result);
    return result;
  }
  
  /**
   * Форматировать состояние среды для AI (legacy, используется как fallback)
   */
  private formatStateForAI(state: EnvironmentState): string {
    return ContextOptimizer.createCompactStatePrompt(state, this.contextSummary);
  }
  
  /**
   * Сжать историю через суммаризатор
   */
  private async compressHistory(): Promise<void> {
    if (!this.summarizer) return;
    
    try {
      logger.debug('Сжатие истории...');
      const summary = await this.summarizer.summarize(
        this.history.getMessages(),
        this.currentTask
      );
      
      if (summary) {
        this.contextSummary = summary;
        // Очищаем старую историю, оставляем только последние 2 сообщения
        this.history.compressWithSummary(2, `[ПРОГРЕСС: ${summary}]`);
        logger.debug('История сжата', { summaryLength: summary.length });
      }
    } catch (error) {
      logger.warn('Не удалось сжать историю', { error });
    }
  }
}
