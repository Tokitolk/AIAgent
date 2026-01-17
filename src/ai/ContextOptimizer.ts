import { EnvironmentState, InteractiveElement } from '../types/index.js';

/**
 * Оптимизатор контекста
 * Сжимает данные для экономии токенов
 */
export class ContextOptimizer {
  
  /**
   * Максимальное количество элементов для передачи в LLM
   */
  private static MAX_ELEMENTS = 30;
  
  /**
   * Максимальная длина текста элемента
   */
  private static MAX_TEXT_LENGTH = 50;
  
  /**
   * Максимальная длина summary
   */
  private static MAX_SUMMARY_LENGTH = 500;
  
  /**
   * Оптимизировать состояние среды
   * Убирает лишние данные, сокращает текст
   */
  static optimizeState(state: EnvironmentState): EnvironmentState {
    return {
      ...state,
      summary: this.truncate(state.summary, this.MAX_SUMMARY_LENGTH),
      elements: this.optimizeElements(state.elements),
    };
  }
  
  /**
   * Оптимизировать список элементов
   */
  private static optimizeElements(elements: InteractiveElement[]): InteractiveElement[] {
    // Приоритизация: кнопки и ссылки важнее
    const prioritized = elements.sort((a, b) => {
      const priority: Record<string, number> = {
        button: 1,
        link: 2,
        input: 3,
        select: 4,
        checkbox: 5,
        radio: 6,
        textarea: 7,
        other: 8,
      };
      return (priority[a.type] || 9) - (priority[b.type] || 9);
    });
    
    // Берём только важные элементы
    const limited = prioritized.slice(0, this.MAX_ELEMENTS);
    
    // Сокращаем текст
    return limited.map(el => ({
      ...el,
      text: this.truncate(el.text, this.MAX_TEXT_LENGTH),
      placeholder: el.placeholder ? this.truncate(el.placeholder, 30) : undefined,
      // Убираем selector - не нужен для LLM
      selector: '', 
    }));
  }
  
  /**
   * Обрезать текст
   */
  private static truncate(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 3) + '...';
  }
  
  /**
   * Создать компактное описание состояния
   */
  static createCompactStatePrompt(state: EnvironmentState, summary?: string): string {
    const optimized = this.optimizeState(state);
    
    let prompt = `URL: ${optimized.location}\n`;
    
    if (summary) {
      prompt += `\nПРОГРЕСС: ${summary}\n`;
    }
    
    prompt += `\nСТРАНИЦА: ${optimized.summary}\n`;
    prompt += `\nЭЛЕМЕНТЫ (${optimized.elements.length}):\n`;
    
    // Группируем по типу для компактности
    const byType: Record<string, InteractiveElement[]> = {};
    for (const el of optimized.elements) {
      if (!byType[el.type]) byType[el.type] = [];
      byType[el.type].push(el);
    }
    
    for (const [type, els] of Object.entries(byType)) {
      prompt += `\n[${type.toUpperCase()}]\n`;
      for (const el of els) {
        const text = el.text || el.placeholder || '(без текста)';
        prompt += `  #${el.id}: ${text}\n`;
      }
    }
    
    return prompt;
  }
  
  /**
   * Оценить размер контекста в токенах (примерно)
   */
  static estimateTokens(text: string): number {
    // Грубая оценка: ~4 символа = 1 токен
    return Math.ceil(text.length / 4);
  }
}
