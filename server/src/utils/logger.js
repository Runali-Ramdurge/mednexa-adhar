import winston from 'winston';

const SENSITIVE_KEYS = ['password', 'token', 'authorization', 'secret', 'key', 'cvv', 'otp', 'cardNumber'];

const redactSensitiveData = winston.format((info) => {
  const redact = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(redact);

    const sanitized = {};
    for (const [key, value] of Object.entries(obj)) {
      if (SENSITIVE_KEYS.some((sensitive) => key.toLowerCase().includes(sensitive.toLowerCase()))) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        sanitized[key] = redact(value);
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  };

  // Preserve Winston Symbol metadata (e.g., Symbol.for('level'), Symbol.for('splat'))
  const redacted = redact(info);
  for (const sym of Object.getOwnPropertySymbols(info)) {
    redacted[sym] = info[sym];
  }
  return redacted;
});

export const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'test' ? 'error' : (process.env.LOG_LEVEL || 'info'),
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    redactSensitiveData(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
          return `[${timestamp}] [${level}]: ${message}${metaStr}`;
        })
      ),
    }),
  ],
});
