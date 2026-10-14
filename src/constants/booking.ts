export const MAX_ADVANCE_BOOKING_DAYS = 7
export const APPOINTMENT_RESCHEDULE_MINIMUM_NOTICE_MS = 3 * 60 * 60 * 1000

export const POLI_QUEUE_CODE_MAP: Record<string, string> = {
  'POLI-UMUM': 'UMU',
  'POLI-GIGI': 'GIG',
  'POLI-ANAK': 'ANA',
  'POLI-PENYAKIT-DALAM': 'INT',
  'POLI-KEBIDANAN': 'OBG',
}

export const SESSION_QUEUE_CODE_MAP: Record<string, string> = {
  PAGI: 'P',
  SORE: 'S',
  SIANG: 'SI',
  MALAM: 'M',
  EKSEKUTIF: 'E',
}
