import { Message, MessageContent } from '../types/index.js';

/**
 * Управление историей сообщений с контролем размера контекста
 */
export class MessageHistory {
  private messages: Message[] = [];
  private maxMessages: number;
  
  constructor(maxMessages: number = 50) {
    this.maxMessages = maxMessages;
  }
  
  /**
   * Добавить сообщение
   */
  add(message: Message): void {
    this.messages.push(message);
    
    // Если превысили лимит - сжимаем
    if (this.messages.length > this.maxMessages) {
      this.compress();
    }
  }
  
  /**
   * Добавить результат действия
   */
  addToolResult(toolUseId: string, result: string, isError: boolean = false): void {
    this.messages.push({
      role: 'user',
      content: [{
        type: 'tool_result',
        tool_use_id: toolUseId,
        content: result,
        is_error: isError,
      }]
    });
  }
  
  getMessages(): Message[] {
    return [...this.messages];
  }
  
  clear(): void {
    this.messages = [];
  }
  
  /**
   * Сжать старые сообщения, оставив последние 
   * (Сумаризация)
   */
  private compress(): void {
    // Оставляем первое сообщение (задачу) и последние N сообщений
    const keepFirst = 1;
    const keepLast = Math.floor(this.maxMessages * 0.7);
    
    if (this.messages.length <= keepFirst + keepLast) {
      return;
    }
    
    const first = this.messages.slice(0, keepFirst);
    const last = this.messages.slice(-keepLast);
    
    // Создаём summary сообщение для пропущенных
    const skipped = this.messages.length - keepFirst - keepLast;
    const summaryMessage: Message = {
      role: 'user',
      content: `[System: ${skipped} предыдущих сообщений сжато для экономии контекста]`
    };
    
    this.messages = [...first, summaryMessage, ...last];
  }
  
  /**
   * Сжать историю с кастомным резюме (для суммаризатора)
   */
  compressWithSummary(keepLast: number, summary: string): void {
    if (this.messages.length <= keepLast + 1) {
      return;
    }
    
    const first = this.messages.slice(0, 1);
    const last = this.messages.slice(-keepLast);
    
    const summaryMessage: Message = {
      role: 'user',
      content: summary
    };
    
    this.messages = [...first, summaryMessage, ...last];
  }
  
  get length(): number {
    return this.messages.length;
  }
}
