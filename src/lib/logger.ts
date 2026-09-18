type LogContext = Record<string, unknown>

type LogLevel = 'debug' | 'info' | 'success' | 'warn' | 'error'

function write(level: LogLevel, event: string, context: LogContext = {}) {
  const payload = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    ...context,
  })

  if (level === 'error') {
    console.error(payload)
    return
  }

  if (level === 'warn') {
    console.warn(payload)
    return
  }

  if (level === 'debug') {
    console.debug(payload)
    return
  }

  console.info(payload)
}

export const logger = {
  debug: (event: string, context?: LogContext) =>
    write('debug', event, context),
  info: (event: string, context?: LogContext) => write('info', event, context),
  success: (event: string, context?: LogContext) =>
    write('success', event, context),
  warn: (event: string, context?: LogContext) => write('warn', event, context),
  error: (event: string, context?: LogContext) =>
    write('error', event, context),
}
