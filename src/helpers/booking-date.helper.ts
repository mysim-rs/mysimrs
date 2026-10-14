import { MAX_ADVANCE_BOOKING_DAYS } from '#/constants/booking'
import type { BookingValidationResult } from '#/types/booking'

export function validateBookingDateRange(
  dateString: string,
  baseDate: Date = new Date(),
): BookingValidationResult {
  const trimmed = (dateString || '').split('T')[0].trim()

  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) {
    return {
      valid: false,
      error: 'Format tanggal booking tidak valid (wajib YYYY-MM-DD)',
    }
  }

  const targetYear = Number(match[1])
  const targetMonth = Number(match[2]) - 1
  const targetDay = Number(match[3])
  const targetDate = new Date(targetYear, targetMonth, targetDay)

  if (
    targetDate.getFullYear() !== targetYear ||
    targetDate.getMonth() !== targetMonth ||
    targetDate.getDate() !== targetDay
  ) {
    return {
      valid: false,
      error: 'Tanggal kalender booking tidak valid',
    }
  }

  const baseYear = baseDate.getFullYear()
  const baseMonth = baseDate.getMonth()
  const baseDay = baseDate.getDate()
  const normalizedBase = new Date(baseYear, baseMonth, baseDay)

  const diffMs = targetDate.getTime() - normalizedBase.getTime()
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays < 0) {
    return {
      valid: false,
      diffDays,
      error: 'Tanggal booking di luar rentang H-0 sampai H+7 (tidak boleh di masa lalu)',
    }
  }

  if (diffDays > MAX_ADVANCE_BOOKING_DAYS) {
    return {
      valid: false,
      diffDays,
      error: `Tanggal booking di luar rentang H-0 sampai H+7 (maksimal ${MAX_ADVANCE_BOOKING_DAYS} hari ke depan)`,
    }
  }

  return {
    valid: true,
    diffDays,
  }
}
