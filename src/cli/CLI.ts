import * as readline from 'readline';
import chalk from 'chalk';

/**
 * CLI интерфейс для взаимодействия с агентом
 */
export class CLI {
  private rl: readline.Interface;
  
  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
  }
  
  /**
   * Показать приветствие
   */
  showWelcome(): void {
    // UI вывод идёт через process.stdout, не через логгер
    process.stdout.write(chalk.bold.blue('\n╔════════════════════════════════════════╗\n'));
    process.stdout.write(chalk.bold.blue('║   🤖 AI Browser Agent                  ║\n'));
    process.stdout.write(chalk.bold.blue('╚════════════════════════════════════════╝\n'));
    process.stdout.write(chalk.gray('Браузер открыт. Введите задачу для агента.\n'));
    process.stdout.write(chalk.gray('Команды: "выход" или "exit" для завершения\n\n'));
  }
  
  /**
   * Запросить задачу у пользователя
   */
  async askTask(): Promise<string | null> {
    return new Promise((resolve) => {
      this.rl.question(chalk.green('📝 Задача: '), (answer) => {
        const trimmed = answer.trim();
        
        if (trimmed.toLowerCase() === 'выход' || trimmed.toLowerCase() === 'exit') {
          resolve(null);
        } else if (trimmed === '') {
          resolve(this.askTask() as Promise<string | null>);
        } else {
          resolve(trimmed);
        }
      });
    });
  }
  
  /**
   * Задать вопрос пользователю (от имени агента)
   */
  async askUser(question: string): Promise<string> {
    return new Promise((resolve) => {
      this.rl.question(chalk.magenta(`❓ ${question}: `), (answer) => {
        resolve(answer.trim());
      });
    });
  }
  
  /**
   * Запросить подтверждение
   */
  async confirm(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      this.rl.question(chalk.red(`⚠️  ${message} (да/нет): `), (answer) => {
        const lower = answer.trim().toLowerCase();
        resolve(lower === 'да' || lower === 'yes' || lower === 'y' || lower === 'д');
      });
    });
  }
  
  /**
   * Показать сообщение
   */
  log(message: string): void {
    process.stdout.write(message + '\n');
  }

  /**
   * Показать ошибку
   */
  error(message: string): void {
    process.stderr.write(chalk.red(`❌ ${message}`) + '\n');
  }

  /**
   * Показать успех
   */
  success(message: string): void {
    process.stdout.write(chalk.green(`✅ ${message}`) + '\n');
  }
  
  /**
   * Закрыть CLI
   */
  close(): void {
    this.rl.close();
  }
}
