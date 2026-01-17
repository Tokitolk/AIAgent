import { IAction } from '../../core/interfaces/IAction.js';
import { ActionResult, ParameterSchema } from '../../types/index.js';
import { PlaywrightDriver } from './PlaywrightDriver.js';

/**
 * Базовый класс для действий браузера
 */
abstract class BrowserAction implements IAction {
  abstract name: string;
  abstract description: string;
  abstract parameters: ParameterSchema;
  dangerous = false;
  
  constructor(protected driver: PlaywrightDriver) {}
  
  abstract execute(params: Record<string, any>): Promise<ActionResult>;
}

/**
 * Клик по элементу
 */
export class ClickAction extends BrowserAction {
  name = 'click';
  description = 'Кликнуть на интерактивный элемент по его ID';
  parameters: ParameterSchema = {
    type: 'object',
    properties: {
      element_id: {
        type: 'number',
        description: 'ID элемента из списка интерактивных элементов',
      },
    },
    required: ['element_id'],
  };
  
  private elementMap: Map<number, string>;
  
  constructor(driver: PlaywrightDriver, elementMap: Map<number, string>) {
    super(driver);
    this.elementMap = elementMap;
  }
  
  async execute(params: Record<string, any>): Promise<ActionResult> {
    const selector = this.elementMap.get(params.element_id);
    if (!selector) {
      return { success: false, error: `Элемент с ID ${params.element_id} не найден` };
    }
    
    try {
      await this.driver.click(selector);
      return { success: true, data: `Клик по элементу ${params.element_id}` };
    } catch (error) {
      return { success: false, error: `Не удалось кликнуть: ${error}` };
    }
  }
}

/**
 * Ввод текста
 */
export class TypeAction extends BrowserAction {
  name = 'type';
  description = 'Ввести текст в поле ввода';
  parameters: ParameterSchema = {
    type: 'object',
    properties: {
      element_id: {
        type: 'number',
        description: 'ID поля ввода из списка интерактивных элементов',
      },
      text: {
        type: 'string',
        description: 'Текст для ввода',
      },
    },
    required: ['element_id', 'text'],
  };
  
  private elementMap: Map<number, string>;
  
  constructor(driver: PlaywrightDriver, elementMap: Map<number, string>) {
    super(driver);
    this.elementMap = elementMap;
  }
  
  async execute(params: Record<string, any>): Promise<ActionResult> {
    const selector = this.elementMap.get(params.element_id);
    if (!selector) {
      return { success: false, error: `Элемент с ID ${params.element_id} не найден` };
    }
    
    try {
      await this.driver.type(selector, params.text);
      return { success: true, data: `Введён текст в элемент ${params.element_id}` };
    } catch (error) {
      return { success: false, error: `Не удалось ввести текст: ${error}` };
    }
  }
}

/**
 * Переход по URL
 */
export class NavigateAction extends BrowserAction {
  name = 'navigate';
  description = 'Перейти по URL адресу';
  parameters: ParameterSchema = {
    type: 'object',
    properties: {
      url: {
        type: 'string',
        description: 'URL для перехода (полный, включая https://)',
      },
    },
    required: ['url'],
  };
  
  async execute(params: Record<string, any>): Promise<ActionResult> {
    try {
      await this.driver.navigate(params.url);
      return { success: true, data: `Переход на ${params.url}` };
    } catch (error) {
      return { success: false, error: `Не удалось перейти: ${error}` };
    }
  }
}

/**
 * Прокрутка страницы
 */
export class ScrollAction extends BrowserAction {
  name = 'scroll';
  description = 'Прокрутить страницу вверх или вниз';
  parameters: ParameterSchema = {
    type: 'object',
    properties: {
      direction: {
        type: 'string',
        description: 'Направление прокрутки',
        enum: ['up', 'down'],
      },
    },
    required: ['direction'],
  };
  
  async execute(params: Record<string, any>): Promise<ActionResult> {
    try {
      await this.driver.scroll(params.direction);
      return { success: true, data: `Прокрутка ${params.direction}` };
    } catch (error) {
      return { success: false, error: `Не удалось прокрутить: ${error}` };
    }
  }
}

/**
 * Нажатие клавиши
 */
export class PressKeyAction extends BrowserAction {
  name = 'press_key';
  description = 'Нажать клавишу на клавиатуре (Enter, Escape, Tab и т.д.)';
  parameters: ParameterSchema = {
    type: 'object',
    properties: {
      key: {
        type: 'string',
        description: 'Название клавиши (Enter, Escape, Tab, ArrowDown, ArrowUp)',
      },
    },
    required: ['key'],
  };
  
  async execute(params: Record<string, any>): Promise<ActionResult> {
    try {
      await this.driver.press(params.key);
      return { success: true, data: `Нажата клавиша ${params.key}` };
    } catch (error) {
      return { success: false, error: `Не удалось нажать клавишу: ${error}` };
    }
  }
}

/**
 * Ожидание
 */
export class WaitAction extends BrowserAction {
  name = 'wait';
  description = 'Подождать указанное количество секунд (для загрузки контента)';
  parameters: ParameterSchema = {
    type: 'object',
    properties: {
      seconds: {
        type: 'number',
        description: 'Количество секунд для ожидания (1-10)',
      },
    },
    required: ['seconds'],
  };
  
  async execute(params: Record<string, any>): Promise<ActionResult> {
    const seconds = Math.min(Math.max(params.seconds, 1), 10);
    await new Promise(resolve => setTimeout(resolve, seconds * 1000));
    return { success: true, data: `Ожидание ${seconds} сек` };
  }
}

/**
 * Вернуться назад
 */
export class GoBackAction extends BrowserAction {
  name = 'go_back';
  description = 'Вернуться на предыдущую страницу в истории браузера';
  parameters: ParameterSchema = {
    type: 'object',
    properties: {},
    required: [],
  };
  
  async execute(): Promise<ActionResult> {
    try {
      const page = this.driver.getPage();
      await page.goBack({ waitUntil: 'domcontentloaded' });
      return { success: true, data: 'Возврат на предыдущую страницу' };
    } catch (error) {
      return { success: false, error: `Не удалось вернуться: ${error}` };
    }
  }
}
