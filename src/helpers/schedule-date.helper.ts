import { DAY_NAMES } from '#/constants/schedule'
import type { DayOfWeek } from '#/types/schedule'

export function convertDateToDayOfWeek(dateInput: string | Date): DayOfWeek {
  let date: Date

  if (typeof dateInput === 'string') {
    const parts = dateInput.split('T')[0].split('-').map(Number)
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      date = new Date(parts[0], parts[1] - 1, parts[2])
    } else {
      date = new Date(dateInput)
    }
  } else {
    date = dateInput
  }

  const jsDay = date.getDay()
  return (jsDay === 0 ? 7 : jsDay) as DayOfWeek
}

export function formatDateString(dateInput: string | Date): string {
  if (typeof dateInput === 'string') {
    return dateInput.split('T')[0]
  }
  const year = dateInput.getFullYear()
  const month = String(dateInput.getMonth() + 1).padStart(2, '0')
  const day = String(dateInput.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getDayName(dayOfWeek: number): string {
  const normalized = (dayOfWeek >= 1 && dayOfWeek <= 7 ? dayOfWeek : 1) as DayOfWeek
  return DAY_NAMES[normalized] || 'Senin'
}
