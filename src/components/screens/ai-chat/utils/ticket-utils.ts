export const CONVERSATION_KEY = 'mysimrs_ai_conversation_id'

export function getValidTicketText(val: any, fallback: string): string {
  if (val === undefined || val === null || val === 'undefined' || val === 'null' || val === '') {
    return fallback
  }
  return String(val).trim()
}

export function getFormattedTicketDate(widgetData?: Record<string, any>): string {
  if (!widgetData) return new Date().toISOString().split('T')[0]
  const raw = widgetData.date ?? widgetData.scheduledDate ?? widgetData.createdAt
  if (raw === undefined || raw === null || raw === 'undefined' || raw === 'null' || raw === '') {
    return new Date().toISOString().split('T')[0]
  }
  return String(raw).split('T')[0]
}
