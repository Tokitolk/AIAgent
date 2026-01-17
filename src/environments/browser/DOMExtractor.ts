import { PlaywrightDriver } from './PlaywrightDriver.js';
import { InteractiveElement } from '../../types/index.js';

/**
 * Извлечение интерактивных элементов со страницы
 */
export class DOMExtractor {
  constructor(private driver: PlaywrightDriver) {}
  
  /**
   * Извлечь все интерактивные элементы со страницы
   */
  async extractElements(): Promise<InteractiveElement[]> {
    const page = this.driver.getPage();
    
    const elements = await page.evaluate(() => {
      const results: any[] = [];
      let id = 1;
      
      // Селекторы интерактивных элементов
      const selectors = [
        'a[href]',
        'button',
        'input:not([type="hidden"])',
        'select',
        'textarea',
        '[role="button"]',
        '[role="link"]',
        '[onclick]',
        '[tabindex]:not([tabindex="-1"])',
      ];
      
      const seen = new Set<Element>();
      
      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        
        for (const el of elements) {
          // Пропускаем дубликаты
          if (seen.has(el)) continue;
          seen.add(el);
          
          // Пропускаем невидимые элементы
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          
          // Определяем тип
          let type: string = 'other';
          const tagName = el.tagName.toLowerCase();
          
          if (tagName === 'a') type = 'link';
          else if (tagName === 'button' || el.getAttribute('role') === 'button') type = 'button';
          else if (tagName === 'input') {
            const inputType = (el as HTMLInputElement).type;
            if (inputType === 'checkbox') type = 'checkbox';
            else if (inputType === 'radio') type = 'radio';
            else type = 'input';
          }
          else if (tagName === 'select') type = 'select';
          else if (tagName === 'textarea') type = 'textarea';
          
          // Получаем текст
          let text = '';
          if (tagName === 'input' || tagName === 'textarea') {
            text = (el as HTMLInputElement).placeholder || (el as HTMLInputElement).name || '';
          } else {
            text = (el.textContent || '').trim().substring(0, 100);
          }
          
          // Если текста нет, пробуем aria-label или title
          if (!text) {
            text = el.getAttribute('aria-label') || el.getAttribute('title') || '';
          }
          
          // Пропускаем элементы без текста (неинформативные)
          if (!text && type !== 'input' && type !== 'textarea') continue;
          
          // Генерируем уникальный селектор
          let uniqueSelector = '';
          
          // Пробуем id
          if (el.id) {
            uniqueSelector = `#${CSS.escape(el.id)}`;
          }
          // Пробуем data-testid
          else if (el.getAttribute('data-testid')) {
            uniqueSelector = `[data-testid="${CSS.escape(el.getAttribute('data-testid')!)}"]`;
          }
          // Пробуем name для input
          else if (tagName === 'input' && (el as HTMLInputElement).name) {
            uniqueSelector = `input[name="${CSS.escape((el as HTMLInputElement).name)}"]`;
          }
          // Генерируем путь
          else {
            const path: string[] = [];
            let current: Element | null = el;
            
            while (current && current !== document.body) {
              let selector = current.tagName.toLowerCase();
              
              if (current.id) {
                selector = `#${CSS.escape(current.id)}`;
                path.unshift(selector);
                break;
              }
              
              // Добавляем индекс среди siblings
              const parent = current.parentElement;
              if (parent) {
                const siblings = Array.from(parent.children).filter(
                  c => c.tagName === current!.tagName
                );
                if (siblings.length > 1) {
                  const index = siblings.indexOf(current) + 1;
                  selector += `:nth-of-type(${index})`;
                }
              }
              
              path.unshift(selector);
              current = current.parentElement;
            }
            
            uniqueSelector = path.join(' > ');
          }
          
          results.push({
            id: id++,
            type,
            text: text.substring(0, 100),
            placeholder: tagName === 'input' ? (el as HTMLInputElement).placeholder : undefined,
            value: tagName === 'input' ? (el as HTMLInputElement).value : undefined,
            enabled: !(el as HTMLButtonElement).disabled,
            selector: uniqueSelector,
          });
          
          // Лимит элементов для контроля токенов
          if (results.length >= 50) break;
        }
        
        if (results.length >= 50) break;
      }
      
      return results;
    });
    
    return elements;
  }
  
  /**
   * Получить основной контент страницы (сжатый)
   */
  async extractContent(): Promise<string> {
    const page = this.driver.getPage();
    
    const content = await page.evaluate(() => {
      // Пытаемся найти основной контент
      const main = document.querySelector('main, article, [role="main"], .content, #content');
      const target = main || document.body;
      
      // Получаем текст, убирая скрипты и стили
      const clone = target.cloneNode(true) as Element;
      clone.querySelectorAll('script, style, noscript, svg, iframe').forEach(el => el.remove());
      
      let text = clone.textContent || '';
      
      // Сжимаем пробелы
      text = text.replace(/\s+/g, ' ').trim();
      
      // Ограничиваем размер
      if (text.length > 2000) {
        text = text.substring(0, 2000) + '...';
      }
      
      return text;
    });
    
    return content;
  }
}
