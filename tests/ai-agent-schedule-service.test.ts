import { describe, expect, test } from 'bun:test'
import { and, eq } from 'drizzle-orm'

import { db } from '#/db'
import {
  encounters,
  facilities,
  patients,
  scheduleOverrides,
  user,
} from '#/db/schema'
import {
  extractScheduleDate,
  extractScheduleQuery,
} from '#/helpers/ai-schedule.helper'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import {
  lookupDoctorSchedulesForAi,
} from '#/services/ai-agent-schedule.service'
import {
  createSchedule,
  createScheduleOverride,
  deleteSchedule,
} from '#/services/schedule.service'

describe('AI Agent Doctor Schedule Service (Issue #5 Seam)', () => {
  describe('ai-schedule.helper date and query extraction', () => {
    test('extracts date from Indonesian relative expressions and explicit formats', () => {
      const refDate = new Date('2026-10-14T00:00:00Z') // Wednesday

      expect(extractScheduleDate('jadwal hari ini', refDate)).toBe('2026-10-14')
      expect(extractScheduleDate('apakah ada dokter besok', refDate)).toBe('2026-10-15')
      expect(extractScheduleDate('jadwal praktek lusa', refDate)).toBe('2026-10-16')
      expect(extractScheduleDate('mau periksa h+3', refDate)).toBe('2026-10-17')
      expect(extractScheduleDate('booking tanggal 2026-10-20', refDate)).toBe('2026-10-20')
    })

    test('extracts specialization query from colloquial phrases', () => {
      expect(extractScheduleQuery('dokter obgyn yang praktek')).toBe('obgyn')
      expect(extractScheduleQuery('cek dokter kandungan')).toBe('obgyn')
      expect(extractScheduleQuery('mau periksa hamil')).toBe('obgyn')
      expect(extractScheduleQuery('jadwal usg')).toBe('obgyn')
      expect(extractScheduleQuery('jadwal dokter anak hari ini')).toBe('anak')
      expect(extractScheduleQuery('imunisasi bayi')).toBe('anak')
      expect(extractScheduleQuery('spesialis pediatri')).toBe('anak')
      expect(extractScheduleQuery('sakit gigi')).toBe('gigi')
    })
  })

  describe('lookupDoctorSchedulesForAi - SIMRS Data Grounding & Quota', () => {
    // Helper to get doctor
    async function getDoctor(org: 'A' | 'B') {
      const docs = await db
        .select()
        .from(user)
        .where(and(eq(user.satusehatOrganization, org), eq(user.role, 'dokter')))
        .limit(2)
      return docs
    }

    // Helper to get facility
    async function getFacility(org: 'A' | 'B', identifier: string) {
      const facs = await db
        .select()
        .from(facilities)
        .where(
          and(
            eq(facilities.satusehatOrganization, org),
            eq(facilities.identifier, identifier),
          ),
        )
        .limit(1)
      return facs[0]
    }

    test('returns honest message when no schedule found for date or query', async () => {
      const result = await lookupDoctorSchedulesForAi('A', {
        date: '2026-10-14',
        query: 'NON_EXISTENT_POLI_XYZ',
      })

      expect(result.totalCount).toBe(0)
      expect(result.schedules.length).toBe(0)
      expect(result.responseText.toLowerCase()).toContain('tidak ditemukan')
    })

    test('returns real doctor schedule, remaining quota, and substitute doctor from SIMRS', async () => {
      const doctors = await getDoctor('A')
      const obgynFacility = await getFacility('A', 'POLI-KEBIDANAN')
      const testDate = new Date()
      const testDateStr = formatDateString(testDate)
      const testDayOfWeek = convertDateToDayOfWeek(testDate)
      const uniqueCode = `AI-SCHED-${Date.now()}`

      // Create schedule with quota = 5
      const schedule = await createSchedule(
        'A',
        {
          doctorId: doctors[0].id,
          facilityId: obgynFacility.id,
          dayOfWeek: testDayOfWeek,
          sessionLabel: 'Sesi Siang Obgyn',
          sessionCode: uniqueCode,
          startTime: '10:30',
          endTime: '13:30',
          quota: 5,
        },
        'administrasi',
      )

      // Create substitute doctor override
      let overrideId: string | undefined
      if (doctors.length > 1) {
        const override = await createScheduleOverride(
          'A',
          {
            scheduleId: schedule.id,
            overrideDate: testDateStr,
            replacementDoctorId: doctors[1].id,
          },
          'administrasi',
        )
        overrideId = override.id
      }

      let emittedWidget: any = null
      const setWidget = (w: any) => {
        emittedWidget = w
      }

      try {
        const res = await lookupDoctorSchedulesForAi(
          'A',
          {
            date: testDateStr,
            query: 'obgyn',
          },
          setWidget,
        )

        expect(res.totalCount).toBeGreaterThan(0)
        const found = res.schedules.find((s) => s.id === schedule.id)
        expect(found).toBeDefined()
        expect(found?.session.startTime).toBe('10:30')
        expect(found?.session.endTime).toBe('13:30')
        expect(found?.session.remainingQuota).toBe(5)
        expect(found?.session.isFull).toBe(false)

        // Check response text has real hours and quota
        expect(res.responseText).toContain('10:30 - 13:30 WIB')
        expect(res.responseText).toContain('Sisa Kuota: 5')

        if (overrideId) {
          expect(found?.isReplacement).toBe(true)
          expect(res.responseText.toLowerCase()).toContain('dokter pengganti')
        }

        // Check widget emitted with valid SIMRS options
        expect(emittedWidget).not.toBeNull()
        expect(emittedWidget.type).toBe('quick_chips')
        const matchingOption = emittedWidget.data.options.find(
          (o: any) => o.scheduleId === schedule.id,
        )
        expect(matchingOption).toBeDefined()
        expect(matchingOption.poliIdentifier).toBe('POLI-KEBIDANAN')
      } finally {
        if (overrideId) {
          await db.delete(scheduleOverrides).where(eq(scheduleOverrides.id, overrideId))
        }
        await deleteSchedule('A', schedule.id, 'administrasi')
      }
    }, 30000)

    test('honest presentation when session is full: does not claim available', async () => {
      const doctors = await getDoctor('A')
      const obgynFacility = await getFacility('A', 'POLI-KEBIDANAN')
      const testDate = new Date()
      const testDateStr = formatDateString(testDate)
      const testDayOfWeek = convertDateToDayOfWeek(testDate)
      const uniqueCode = `FULL-SCHED-${Date.now()}`

      // Create schedule with quota = 1
      const schedule = await createSchedule(
        'A',
        {
          doctorId: doctors[0].id,
          facilityId: obgynFacility.id,
          dayOfWeek: testDayOfWeek,
          sessionLabel: 'Sesi Penuh Obgyn',
          sessionCode: uniqueCode,
          startTime: '14:00',
          endTime: '16:00',
          quota: 1,
        },
        'administrasi',
      )

      // Book 1 encounter to make it full
      const [patient] = await db
        .select()
        .from(patients)
        .where(eq(patients.satusehatOrganization, 'A'))
        .limit(1)

      const [enc] = await db
        .insert(encounters)
        .values({
          satusehatOrganization: 'A',
          patientId: patient.id,
          patientName: patient.nameText,
          encounterType: 'ambulatory',
          status: 'planned',
          bookingDate: testDateStr,
          scheduleId: schedule.id,
          sessionCode: uniqueCode,
          locationId: obgynFacility.id,
          locationIdentifier: 'POLI-KEBIDANAN',
          locationName: obgynFacility.name,
          queueNumber: `KEB-P-01`,
        })
        .returning()

      try {
        const res = await lookupDoctorSchedulesForAi('A', {
          date: testDateStr,
          query: uniqueCode,
        })

        expect(res.totalCount).toBe(1)
        expect(res.schedules[0].session.remainingQuota).toBe(0)
        expect(res.schedules[0].session.isFull).toBe(true)

        // Text explicitly marks KUOTA PENUH and does not claim available
        expect(res.responseText).toContain('[KUOTA PENUH]')
        expect(res.responseText).toContain('Sisa kuota: 0')
      } finally {
        await db.delete(encounters).where(eq(encounters.id, enc.id))
        await deleteSchedule('A', schedule.id, 'administrasi')
      }
    }, 30000)
  })
})
