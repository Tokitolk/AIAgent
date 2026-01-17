import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { Message, AIResponse, ToolCall } from '../types/index.js';
import { IAction } from '../core/interfaces/IAction.js';
import { actionsToTools, Tool } from './ToolBuilder.js';
import { getSystemPrompt, getStatePrompt } from './prompts.js';
import { logger } from '../utils/logger.js';
import { getBaseUrl, usesNativeSDK } from '../config/constants.js';
import type { AIProvider } from '../config/constants.js';

export type { AIProvider } from '../config/constants.js';

export interface AIClientConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

/**
 * Унифицированный клиент для работы с разными AI провайдерами
 */
export class AIClient {
  private provider: AIProvider;
  private anthropicClient?: Anthropic;
  private openaiClient?: OpenAI;
  private model: string;
  
  constructor(config: AIClientConfig) {
    this.provider = config.provider;
    this.model = config.model;
    
    if (usesNativeSDK(config.provider)) {
      this.anthropicClient = new Anthropic({ apiKey: config.apiKey });
    } else {
      // OpenAI SDK работает с OpenRouter, OpenAI, Z.AI
      this.openaiClient = new OpenAI({
        apiKey: config.apiKey,
        baseURL: getBaseUrl(config.provider, config.baseUrl),
      });
    }
    
    logger.info(`AI Client инициализирован`, { provider: config.provider, model: config.model });
  }
  
  /**
   * Построить tools из списка действий
   */
  buildTools(actions: IAction[]): Tool[] {
    return actionsToTools(actions);
  }
  
  /**
   * Отправить сообщение и получить ответ
   */
  async chat(
    messages: Message[],
    tools: Tool[],
    currentState: string
  ): Promise<AIResponse> {
    if (usesNativeSDK(this.provider)) {
      return this.chatAnthropic(messages, tools, currentState);
    } else {
      return this.chatOpenAI(messages, tools, currentState);
    }
  }
  
  /**
   * Чат через Anthropic API
   */
  private async chatAnthropic(
    messages: Message[],
    tools: Tool[],
    currentState: string
  ): Promise<AIResponse> {
    const apiMessages = this.prepareMessagesForAnthropic(messages, currentState);
    
    try {
      const response = await this.anthropicClient!.messages.create({
        model: this.model,
        max_tokens: 4096,
        system: getSystemPrompt(),
        tools: tools,
        messages: apiMessages,
      });
      
      return this.parseAnthropicResponse(response);
    } catch (error) {
      logger.error('Ошибка Anthropic API', { error });
      throw new Error(`Ошибка Anthropic API: ${error}`);
    }
  }
  
  /**
   * Чат через OpenAI-совместимый API (OpenRouter, OpenAI, Z.AI)
   */
  private async chatOpenAI(
    messages: Message[],
    tools: Tool[],
    currentState: string
  ): Promise<AIResponse> {
    const apiMessages = this.prepareMessagesForOpenAI(messages, currentState);
    const openaiTools = this.convertToolsToOpenAI(tools);
    
    // Быстрый retry (без долгих задержек)
    const maxRetries = 2;
    let lastError: any;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.openaiClient!.chat.completions.create({
          model: this.model,
          max_tokens: 1024,
          messages: apiMessages,
          tools: openaiTools,
        });
        
        return this.parseOpenAIResponse(response);
      } catch (error: any) {
        lastError = error;
        
        // Проверяем тип ошибки
        const isRateLimit = error?.status === 429 || error?.message?.includes('429');
        const isConnectionError = error?.message?.includes('Connection error') || error?.code === 'ECONNREFUSED';
        
        // При rate limit - быстрый retry (0.5s, 1s)
        if (isRateLimit && attempt < maxRetries) {
          const waitTime = attempt * 500; // 0.5s, 1s
          logger.warn(`Rate limit, retry через ${waitTime}ms`);
          await this.sleep(waitTime);
          continue;
        }
        
        if (isConnectionError) {
          throw new Error(`Нет подключения к ${this.provider.toUpperCase()} API`);
        }
        
        break;
      }
    }
    
    // Логируем полную ошибку для отладки
    logger.error('Полная ошибка API', { error: JSON.stringify(lastError, null, 2) });
    throw new Error(`${this.provider.toUpperCase()}: ${lastError?.error?.message || lastError?.message || 'Ошибка API'}`);
  }
  
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Подготовить сообщения для Anthropic
   */
  private prepareMessagesForAnthropic(messages: Message[], currentState: string): any[] {
    const result: any[] = [];
    
    for (const msg of messages) {
      if (typeof msg.content === 'string') {
        result.push({ role: msg.role, content: msg.content });
      } else {
        result.push({ role: msg.role, content: msg.content });
      }
    }
    
    // Добавляем состояние
    const stateMessage = getStatePrompt(currentState);
    if (result.length === 0 || result[result.length - 1].role !== 'user') {
      result.push({ role: 'user', content: stateMessage });
    } else if (result.length === 1) {
      result[0].content += stateMessage;
    }
    
    return result;
  }
  
  /**
   * Подготовить сообщения для OpenAI
   */
  private prepareMessagesForOpenAI(messages: Message[], currentState: string): any[] {
    const result: any[] = [
      { role: 'system', content: getSystemPrompt() }
    ];
    
    for (const msg of messages) {
      if (typeof msg.content === 'string') {
        result.push({ role: msg.role, content: msg.content });
      } else {
        // Конвертируем tool_result в формат OpenAI
        for (const block of msg.content) {
          if (block.type === 'tool_result') {
            result.push({
              role: 'tool',
              tool_call_id: block.tool_use_id,
              content: block.content || '',
            });
          }
        }
      }
    }
    
    // Добавляем текущее состояние
    result.push({ role: 'user', content: getStatePrompt(currentState) });
    
    return result;
  }
  
  /**
   * Конвертировать tools в формат OpenAI
   */
  private convertToolsToOpenAI(tools: Tool[]): any[] {
    return tools.map(tool => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.input_schema,
      },
    }));
  }
  
  /**
   * Распарсить ответ от Anthropic
   */
  private parseAnthropicResponse(response: Anthropic.Message): AIResponse {
    let text: string | undefined;
    let toolCall: ToolCall | undefined;
    let done = false;
    let summary: string | undefined;
    
    for (const block of response.content) {
      if (block.type === 'text') {
        text = block.text;
      } else if (block.type === 'tool_use') {
        if (block.name === 'task_complete') {
          done = true;
          summary = (block.input as any).summary;
        }
        
        toolCall = {
          id: block.id,
          name: block.name,
          params: block.input as Record<string, any>,
        };
      }
    }
    
    return { text, toolCall, done, summary };
  }
  
  /**
   * Распарсить ответ от OpenAI
   */
  private parseOpenAIResponse(response: OpenAI.Chat.Completions.ChatCompletion): AIResponse {
    const choice = response.choices[0];
    const message = choice.message;
    
    let text = message.content || undefined;
    let toolCall: ToolCall | undefined;
    let done = false;
    let summary: string | undefined;
    
    if (message.tool_calls && message.tool_calls.length > 0) {
      const tc = message.tool_calls[0];
      
      // Проверяем тип tool call (OpenAI SDK поддерживает разные типы)
      if (tc.type === 'function') {
        const params = JSON.parse(tc.function.arguments || '{}');
        
        if (tc.function.name === 'task_complete') {
          done = true;
          summary = params.summary;
        }
        
        toolCall = {
          id: tc.id,
          name: tc.function.name,
          params,
        };
      }
    }
    
    return { text, toolCall, done, summary };
  }
}
