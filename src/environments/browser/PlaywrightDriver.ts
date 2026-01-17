import { chromium, Browser, BrowserContext, Page } from 'playwright';
import * as path from 'path';
import * as fs from 'fs';

export interface BrowserConfig {
  headless: boolean;
  userDataDir: string;
}

/**
 * Низкоуровневый драйвер для Playwright
 */
export class PlaywrightDriver {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private config: BrowserConfig;
  
  constructor(config: BrowserConfig) {
    this.config = config;
  }
  
  /**
   * Запустить браузер
   */
  async launch(): Promise<void> {
    // Создаём папку для данных пользователя
    if (!fs.existsSync(this.config.userDataDir)) {
      fs.mkdirSync(this.config.userDataDir, { recursive: true });
    }
    
    this.context = await chromium.launchPersistentContext(
      this.config.userDataDir,
      {
        headless: this.config.headless,
        viewport: { width: 1280, height: 800 },
        args: [
          '--disable-blink-features=AutomationControlled',
          '--no-sandbox',
        ],
      }
    );
    
    const pages = this.context.pages();
    this.page = pages.length > 0 ? pages[0] : await this.context.newPage();
    
    if (this.page.url() === 'about:blank') {
      await this.page.goto('https://www.google.com');
    }
  }
  
  async close(): Promise<void> {
    if (this.context) {
      await this.context.close();
      this.context = null;
      this.page = null;
    }
  }

  getPage(): Page {
    if (!this.page) {
      throw new Error('Браузер не запущен');
    }
    return this.page;
  }
  
  async navigate(url: string): Promise<void> {
    const page = this.getPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.waitForStable();
  }
  
  async click(selector: string): Promise<void> {
    const page = this.getPage();
    await page.click(selector, { timeout: 10000 });
    await this.waitForStable();
  }
  
  async type(selector: string, text: string): Promise<void> {
    const page = this.getPage();
    await page.fill(selector, text, { timeout: 10000 });
  }

  async press(key: string): Promise<void> {
    const page = this.getPage();
    await page.keyboard.press(key);
    await this.waitForStable();
  }
  
  async scroll(direction: 'up' | 'down'): Promise<void> {
    const page = this.getPage();
    const amount = direction === 'down' ? 500 : -500;
    await page.evaluate((y) => window.scrollBy(0, y), amount);
  }
  
  getUrl(): string {
    return this.page?.url() || '';
  }
  
  async getTitle(): Promise<string> {
    return this.page?.title() || '';
  }
  

  private async waitForStable(): Promise<void> {
    const page = this.getPage();
    try {
      await page.waitForLoadState('domcontentloaded', { timeout: 5000 });
      // Небольшая пауза для динамического контента
      await page.waitForTimeout(500);
    } catch {
      // Игнорируем timeout
    }
  }
  
  /**
   * Выполнить JS на странице
   */
  async evaluate<T>(fn: () => T): Promise<T> {
    const page = this.getPage();
    return page.evaluate(fn);
  }
}
