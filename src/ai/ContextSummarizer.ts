import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { Message } from '../types/index.js';
import { logger } from '../utils/logger.js';
import { getBaseUrl, usesNativeSDK } from '../config/constants.js';
import type { AIProvider } from '../config/constants.js';

export interface SummarizerConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
  maxTokens?: number;
}

/**
 * Суммаризатор контекста
 * Использует лёгкую модель для сжатия истории диалога
 */
export class ContextSummarizer {
  private provider: AIProvider;
  private openaiClient?: OpenAI;
  private anthropicClient?: Anthropic;
  private model: string;
  private maxTokens: number;
  
  constructor(config: SummarizerConfig) {
    this.provider = config.provider;
    this.model = config.model;
    this.maxTokens = config.maxTokens || 256;
    
    if (usesNativeSDK(config.provider)) {
      this.anthropicClient = new Anthropic({ apiKey: config.apiKey });
    } else {
      this.openaiClient = new OpenAI({
        apiKey: config.apiKey,
        baseURL: getBaseUrl(config.provider),
      });
    }
    
    logger.debug('Summarizer инициализирован', { provider: config.provider, model: config.model });
  }
  
  /**
   * Суммаризовать историю сообщений
   * Сжимает длинную историю в краткое резюме
   */
  async summarize(messages: Message[], currentTask: string): Promise<string> {
    if (messages.length < 4) {
      // Слишком мало сообщений для суммаризации
      return '';
    }
    
    const historyText = this.messagesToText(messages);
    
    const prompt = `Ты - ассистент для сжатия контекста. Сделай КРАТКОЕ резюме прогресса выполнения задачи.

ЗАДАЧА: ${currentTask}

ИСТОРИЯ ДЕЙСТВИЙ:
${historyText}

Напиши резюме в 2-3 предложениях:
- Что уже сделано
- Текущее состояние (на какой странице, что видим)
- Что осталось сделать

Отвечай ТОЛЬКО резюме, без вступлений.`;

    try {
      if (usesNativeSDK(this.provider) && this.anthropicClient) {
        const response = await this.anthropicClient.messages.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.content[0].type === 'text' ? response.content[0].text : '';
      } else if (this.openaiClient) {
        const response = await this.openaiClient.chat.completions.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.choices[0]?.message?.content || '';
      }
    } catch (error) {
      logger.warn('Ошибка суммаризации, пропускаем', { error });
    }
    
    return '';
  }
  
  /**
   * Конвертировать сообщения в текст для суммаризации
   */
  private messagesToText(messages: Message[]): string {
    const lines: string[] = [];
    
    for (const msg of messages.slice(-10)) { // Последние 10 сообщений
      if (typeof msg.content === 'string') {
        const prefix = msg.role === 'user' ? 'СОСТОЯНИЕ' : 'АГЕНТ';
        // Сокращаем длинный контент
        const content = msg.content.length > 300 
          ? msg.content.substring(0, 300) + '...' 
          : msg.content;
        lines.push(`${prefix}: ${content}`);
      }
    }
    
    return lines.join('\n\n');
  }
}
