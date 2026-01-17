import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { ToolCall, EnvironmentState, AIClientConfig } from '../types/index.js';
import { logger } from '../utils/logger.js';
import { getBaseUrl, usesNativeSDK } from '../config/constants.js';
import type { AIProvider } from '../config/constants.js';

export interface SecurityCheckResult {
  safe: boolean;
  requiresConfirmation: boolean;
  reason?: string;
  riskLevel?: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Security Layer - использует AI для определения опасности действий
 * AI сам решает, это ужастно!
 */
export class SecurityLayer {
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
      this.openaiClient = new OpenAI({
        apiKey: config.apiKey,
        baseURL: getBaseUrl(config.provider, config.baseUrl),
      });
    }
  }
  
  /**
   * Проверить действие на безопасность с помощью AI
   */
  async check(toolCall: ToolCall, state: EnvironmentState): Promise<SecurityCheckResult> {
    const context = this.buildContext(toolCall, state);
    const systemPrompt = this.getSecuritySystemPrompt();
    
    try {
      let text: string;
      
      if (usesNativeSDK(this.provider) && this.anthropicClient) {
        const response = await this.anthropicClient.messages.create({
          model: this.model,
          max_tokens: 300,
          system: systemPrompt,
          messages: [{ role: 'user', content: context }],
        });
        text = response.content[0].type === 'text' ? response.content[0].text : '';
      } else if (this.openaiClient) {
        const response = await this.openaiClient.chat.completions.create({
          model: this.model,
          max_tokens: 300,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: context },
          ],
        });
        text = response.choices[0]?.message?.content || '';
      } else {
        throw new Error('No AI client configured');
      }
      
      return this.parseResponse(text);
      
    } catch (error) {
      logger.warn('Ошибка проверки безопасности, пропускаем');
      return { safe: true, requiresConfirmation: false };
    }
  }
  
  /**
   * Системный промпт для Security AI
   */
  private getSecuritySystemPrompt(): string {
    return `Ты — эксперт по безопасности. Оцени, является ли действие потенциально опасным или деструктивным.

      Опасные действия (требуют подтверждения пользователя):
      - Финансовые операции (оплата, покупка, подписка, перевод денег)
      - Удаление данных (файлы, письма, аккаунты, записи)
      - Ввод чувствительных данных (пароли, данные карт, персональные данные)
      - Необратимые изменения (подтверждение заказа, отмена подписки)
      - Юридические соглашения (согласие с условиями)

      Безопасные действия:
      - Навигация по сайту
      - Поиск информации
      - Чтение контента
      - Обычные клики по меню и ссылкам

      Отвечай ТОЛЬКО в формате JSON без пояснений:
      {"safe":true,"requiresConfirmation":false,"riskLevel":"low","reason":""}

      или

      {"safe":false,"requiresConfirmation":true,"riskLevel":"high","reason":"причина на русском"}`;
  }
  
  /**
   * Построить контекст для анализа безопасности
   */
  private buildContext(toolCall: ToolCall, state: EnvironmentState): string {
    let context = `Анализируй безопасность действия:\n\n`;
    
    context += `Действие: ${toolCall.name}\n`;
    context += `Параметры: ${JSON.stringify(toolCall.params)}\n`;
    context += `Текущий URL: ${state.location}\n`;
    context += `Страница: ${state.summary.substring(0, 300)}\n`;
    
    // Если клик — добавляем информацию об элементе
    if (toolCall.name === 'click' && toolCall.params.element_id) {
      const element = state.elements.find(el => el.id === toolCall.params.element_id);
      if (element) {
        context += `\nЭлемент для клика:\n`;
        context += `- Тип: ${element.type}\n`;
        context += `- Текст: "${element.text}"\n`;
      }
    }
    
    // Если ввод текста
    if (toolCall.name === 'type') {
      const element = state.elements.find(el => el.id === toolCall.params.element_id);
      context += `\nВвод текста: "${toolCall.params.text}"\n`;
      if (element) {
        context += `В поле: "${element.text || element.placeholder || 'без названия'}"\n`;
      }
    }
    
    return context;
  }
  
  private parseResponse(text: string): SecurityCheckResult {
    try {

      const jsonMatch = text.match(/\{[\s\S]*?\}/);
      if (!jsonMatch) {
        throw new Error('JSON не найден в ответе');
      }
      
      const parsed = JSON.parse(jsonMatch[0]);
      
      return {
        safe: parsed.safe ?? true,
        requiresConfirmation: parsed.requiresConfirmation ?? false,
        riskLevel: parsed.riskLevel ?? 'low',
        reason: parsed.reason || undefined,
      };
    } catch (error) {
      logger.debug('Не удалось распарсить ответ Security AI', { text });
      return { safe: true, requiresConfirmation: false };
    }
  }
}
