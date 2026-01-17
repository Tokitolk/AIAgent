import winston from 'winston';
import { configManager } from '../config/ConfigManager.js';

const { combine, timestamp, printf, colorize } = winston.format;

// Кастомный формат для консоли
const consoleFormat = printf(({ level, message, timestamp, ...meta }) => {
  let msg = `${timestamp} [${level}]: ${message}`;
  
  // Добавляем метаданные если есть
  if (Object.keys(meta).length > 0) {
    msg += ` ${JSON.stringify(meta)}`;
  }
  
  return msg;
});

// Формат для файла (без цветов)
const fileFormat = printf(({ level, message, timestamp, ...meta }) => {
  let msg = `${timestamp} [${level.toUpperCase()}]: ${message}`;
  
  if (Object.keys(meta).length > 0) {
    msg += ` ${JSON.stringify(meta)}`;
  }
  
  return msg;
});

/**
 * Создать логгер
 */
export function createLogger(name: string = 'agent'): winston.Logger {
  let config;
  try {
    config = configManager.get();
  } catch {
    // Конфиг ещё не загружен - используем дефолты
    config = { logLevel: 'info', logFile: undefined };
  }
  
  const transports: winston.transport[] = [
    // Консоль - всегда
    new winston.transports.Console({
      format: combine(
        colorize(),
        timestamp({ format: 'HH:mm:ss' }),
        consoleFormat
      ),
    }),
  ];
  
  // Файл - если указан
  if (config.logFile) {
    transports.push(
      new winston.transports.File({
        filename: config.logFile,
        format: combine(
          timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          fileFormat
        ),
      })
    );
  }
  
  return winston.createLogger({
    level: config.logLevel || 'info',
    defaultMeta: { service: name },
    transports,
  });
}

// Глобальный логгер
export const logger = createLogger('agent');
