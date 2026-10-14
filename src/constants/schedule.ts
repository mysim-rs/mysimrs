import type { DayOfWeek } from '#/types/schedule'

export const DAY_NAMES: Record<DayOfWeek, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
}

export const AUTHORIZED_SCHEDULE_ROLES = ['administrasi', 'it'] as const

export type AuthorizedScheduleRole = (typeof AUTHORIZED_SCHEDULE_ROLES)[number]

export const DEFAULT_SESSION_PRESETS = [
  {
    label: 'Pagi',
    code: 'PAGI',
    startTime: '08:00',
    endTime: '12:00',
    quota: 20,
  },
  {
    label: 'Sore',
    code: 'SORE',
    startTime: '13:00',
    endTime: '17:00',
    quota: 20,
  },
  {
    label: 'Eksekutif',
    code: 'EKSEKUTIF',
    startTime: '17:30',
    endTime: '20:30',
    quota: 10,
  },
] as const
