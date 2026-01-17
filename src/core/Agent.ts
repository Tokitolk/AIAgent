import { IEnvironment } from './interfaces/IEnvironment.js';
import { AgentLoop, LoopCallbacks } from './AgentLoop.js';
import { AIClient } from '../ai/AIClient.js';
import { SecurityLayer } from '../security/SecurityLayer.js';
import { ContextSummarizer } from '../ai/ContextSummarizer.js';
import { AgentConfig, AIClientConfig } from '../types/index.js';
import { getModelsConfig } from '../config/models.js';
import { logger } from '../utils/logger.js';

/**
 * Главный класс агента - точка входа для управления
 * Имеется мультиагентность: разные модели для разных задач, по тз
 */
export class Agent {
  private env: IEnvironment;
  private ai: AIClient;
  private security: SecurityLayer;
  private summarizer: ContextSummarizer;
  private loop: AgentLoop;
  private isRunning: boolean = false;
  
  constructor(
    env: IEnvironment,
    config: AgentConfig,
    callbacks: LoopCallbacks = {}
  ) {
    this.env = env;
    
    // Получаем конфигурацию моделей для провайдера
    const modelsConfig = getModelsConfig(config.provider);
    
    // Основной AI клиент
    const aiConfig: AIClientConfig = {
      provider: config.provider,
      apiKey: config.apiKey,
      model: config.model || modelsConfig.main.model,
      baseUrl: config.baseUrl,
    };
    
    this.ai = new AIClient(aiConfig);
    
    // Лёгкая модель (экономия токенов), для Security
    this.security = new SecurityLayer({
      provider: config.provider,
      apiKey: config.apiKey,
      model: modelsConfig.security.model,
      baseUrl: config.baseUrl,
    });
    
    // Лёгкая модель для сумаризации контекста
    this.summarizer = new ContextSummarizer({
      provider: config.provider,
      apiKey: config.apiKey,
      model: modelsConfig.summarizer.model,
      maxTokens: modelsConfig.summarizer.maxTokens,
    });
    
    this.loop = new AgentLoop(
      env,
      this.ai,
      this.security,
      config.maxSteps,
      callbacks,
      this.summarizer
    );
    
    logger.info('Agent инициализирован (мультиагент)', { 
      environment: env.name, 
      mainModel: aiConfig.model,
      summarizerModel: modelsConfig.summarizer.model,
      securityModel: modelsConfig.security.model,
    });
  }
  
  /**
   * Запустить агента (подключаеться к среде)
   */
  async start(): Promise<void> {
    logger.info('Запуск агента...');
    await this.env.connect();
    this.isRunning = true;
    logger.info('Агент запущен', { environment: this.env.name });
  }
  
  /**
   * Остановить агента (отключаеться от среды)
   */
  async stop(): Promise<void> {
    logger.info('Остановка агента...');
    await this.env.disconnect();
    this.isRunning = false;
    logger.info('Агент остановлен');
  }
  
  /**
   * Выполнить задачу
   */
  async executeTask(task: string): Promise<{ success: boolean; summary: string }> {
    if (!this.isRunning) {
      throw new Error('Агент не запущен. Вызовите start() сначала.');
    }
    
    logger.info('Новая задача', { task: task.substring(0, 100) });
    return this.loop.run(task);
  }
  
  /**
   * Проверить, запущен ли агент
   */
  get running(): boolean {
    return this.isRunning;
  }
  
  /**
   * Получить название текущей среды
   */
  get environmentName(): string {
    return this.env.name;
  }
}
