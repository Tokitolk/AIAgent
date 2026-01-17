import { IEnvironment } from '../../core/interfaces/IEnvironment.js';
import { IAction } from '../../core/interfaces/IAction.js';
import { EnvironmentState, ActionResult, InteractiveElement } from '../../types/index.js';
import { PlaywrightDriver, BrowserConfig } from './PlaywrightDriver.js';
import { DOMExtractor } from './DOMExtractor.js';
import {
  ClickAction,
  TypeAction,
  NavigateAction,
  ScrollAction,
  PressKeyAction,
  WaitAction,
  GoBackAction,
} from './BrowserActions.js';

/**
 * Среда браузера - реализация IEnvironment для веб-браузера
 */
export class BrowserEnvironment implements IEnvironment {
  readonly name = 'browser';
  
  private driver: PlaywrightDriver;
  private extractor: DOMExtractor;
  private elementMap: Map<number, string> = new Map();
  private actions: IAction[] = [];
  
  constructor(config: BrowserConfig) {
    this.driver = new PlaywrightDriver(config);
    this.extractor = new DOMExtractor(this.driver);
  }
  
  /**
   * Подключиться к браузеру
   */
  async connect(): Promise<void> {
    await this.driver.launch();
    this.initActions();
  }
  
  /**
   * Отключиться от браузера
   */
  async disconnect(): Promise<void> {
    await this.driver.close();
  }
  
  /**
   * Получить текущее состояние страницы
   */
  async getState(): Promise<EnvironmentState> {
    const url = this.driver.getUrl();
    const title = await this.driver.getTitle();
    const content = await this.extractor.extractContent();
    const elements = await this.extractor.extractElements();
    
    // Обновляем маппинг элементов
    this.updateElementMap(elements);
    
    return {
      location: url,
      summary: `Страница: "${title}"\n\nКонтент:\n${content}`,
      elements,
    };
  }
  
  /**
   * Получить доступные действия
   */
  getActions(): IAction[] {
    return this.actions;
  }
  
  /**
   * Выполнить действие
   */
  async execute(actionName: string, params: Record<string, any>): Promise<ActionResult> {
    const action = this.actions.find(a => a.name === actionName);
    if (!action) {
      return { success: false, error: `Неизвестное действие: ${actionName}` };
    }
    
    return action.execute(params);
  }
  
  /**
   * Инициализировать действия
   */
  private initActions(): void {
    this.actions = [
      new ClickAction(this.driver, this.elementMap),
      new TypeAction(this.driver, this.elementMap),
      new NavigateAction(this.driver),
      new ScrollAction(this.driver),
      new PressKeyAction(this.driver),
      new WaitAction(this.driver),
      new GoBackAction(this.driver),
    ];
  }
  
  /**
   * Обновить маппинг ID → селектор
   */
  private updateElementMap(elements: InteractiveElement[]): void {
    this.elementMap.clear();
    for (const el of elements) {
      this.elementMap.set(el.id, el.selector);
    }
  }
}
