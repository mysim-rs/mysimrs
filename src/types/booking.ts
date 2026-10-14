import type { SatusehatOrganization } from '#/config/account-seed'

export interface CreateBookingPayload {
  patientId: string
  scheduleId?: string
  locationIdentifier?: string
  bookingDate: string // YYYY-MM-DD
  complaint?: string
  encounterType?: 'ambulatory' | 'inpatient' | 'emergency'
}

export interface BookingValidationResult {
  valid: boolean
  error?: string
  diffDays?: number
}

export class BookingValidationError extends Error {
  status = 400
  constructor(message: string) {
    super(message)
    this.name = 'BookingValidationError'
  }
}

export class BookingDateOutOfRangeError extends BookingValidationError {
  constructor(message = 'Tanggal booking di luar rentang H-0 sampai H+7') {
    super(message)
    this.name = 'BookingDateOutOfRangeError'
  }
}

export class PracticeSessionClosedError extends BookingValidationError {
  constructor(message = 'Sesi praktik dokter ditutup pada tanggal yang dipilih') {
    super(message)
    this.name = 'PracticeSessionClosedError'
  }
}

export class HardQuotaExceededError extends BookingValidationError {
  status = 409
  constructor(message = 'Kuota sesi praktik dokter telah penuh') {
    super(message)
    this.name = 'HardQuotaExceededError'
  }
}

export class CrossTenantBookingError extends BookingValidationError {
  status = 403
  constructor(message = 'Booking lintas tenant tidak diizinkan') {
    super(message)
    this.name = 'CrossTenantBookingError'
  }
}

export class ScheduleMismatchError extends BookingValidationError {
  constructor(message = 'Tanggal booking tidak sesuai dengan hari praktik jadwal dokter') {
    super(message)
    this.name = 'ScheduleMismatchError'
  }
}
