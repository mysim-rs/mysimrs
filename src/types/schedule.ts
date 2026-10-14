import type { SatusehatOrganization } from '#/config/account-seed'

export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type ScheduleStatus = 'active' | 'inactive'

export interface PractitionerSchedule {
  id: string
  satusehatOrganization: SatusehatOrganization
  doctorId: string
  doctorName: string
  facilityId: string
  facilityName: string
  facilityIdentifier: string
  dayOfWeek: DayOfWeek
  sessionLabel: string
  sessionCode: string
  startTime: string
  endTime: string
  quota: number
  status: ScheduleStatus
  createdAt: Date
  updatedAt: Date
}

export interface CreateSchedulePayload {
  doctorId: string
  doctorName?: string
  facilityId: string
  facilityName?: string
  facilityIdentifier?: string
  dayOfWeek: number
  sessionLabel: string
  sessionCode: string
  startTime: string
  endTime: string
  quota: number
  status?: ScheduleStatus
}

export interface UpdateSchedulePayload {
  doctorId?: string
  doctorName?: string
  facilityId?: string
  facilityName?: string
  facilityIdentifier?: string
  dayOfWeek?: number
  sessionLabel?: string
  sessionCode?: string
  startTime?: string
  endTime?: string
  quota?: number
  status?: ScheduleStatus
}

export interface PublicScheduleSearchQuery {
  date: string | Date
  query?: string
  poli?: string
  specialization?: string
  availableOnly?: boolean
}

export interface PublicScheduleSearchResult {
  id: string
  satusehatOrganization: SatusehatOrganization
  doctor: {
    id: string
    name: string
  }
  poli: {
    id: string
    name: string
    identifier: string
  }
  session: {
    label: string
    code: string
    startTime: string
    endTime: string
    quota: number
    bookedQuota: number
    remainingQuota: number
    isFull: boolean
  }
  dayOfWeek: DayOfWeek
  dayName: string
  date: string
  status: ScheduleStatus
  isOverridden?: boolean
  isReplacement?: boolean
  originalDoctor?: {
    id: string
    name: string
  }
}

export interface ScheduleOverride {
  id: string
  satusehatOrganization: SatusehatOrganization
  scheduleId: string
  overrideDate: string
  isClosed: boolean
  startTime: string | null
  endTime: string | null
  replacementDoctorId: string | null
  replacementDoctorName: string | null
  reason: string | null
  createdAt: Date
  updatedAt: Date
}

export interface CreateScheduleOverridePayload {
  scheduleId: string
  overrideDate: string
  isClosed?: boolean
  startTime?: string | null
  endTime?: string | null
  replacementDoctorId?: string | null
  replacementDoctorName?: string | null
  reason?: string | null
}

export interface UpdateScheduleOverridePayload {
  isClosed?: boolean
  startTime?: string | null
  endTime?: string | null
  replacementDoctorId?: string | null
  replacementDoctorName?: string | null
  reason?: string | null
}
