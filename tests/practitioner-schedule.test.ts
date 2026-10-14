import { describe, expect, test } from 'bun:test'

import {
  convertDateToDayOfWeek,
  formatDateString,
  getDayName,
} from '#/helpers/schedule-date.helper'
import { listFacilities, listHospitalDoctors } from '#/services/facility.service'
import {
  ScheduleNotFoundError,
  UnauthorizedScheduleError,
  createSchedule,
  deleteSchedule,
  listSchedules,
  searchPublicSchedules,
  updateSchedule,
} from '#/services/schedule.service'

describe('Practitioner Schedule - Weekly Management & Public Search', () => {
  test('date helpers correctly map dates to ISO day of week (1=Senin..7=Minggu)', () => {
    // 2026-10-14 is Wednesday (Rabu = 3)
    expect(convertDateToDayOfWeek('2026-10-14')).toBe(3)
    expect(getDayName(3)).toBe('Rabu')

    // 2026-10-12 is Monday (Senin = 1)
    expect(convertDateToDayOfWeek('2026-10-12')).toBe(1)
    expect(getDayName(1)).toBe('Senin')

    // 2026-10-18 is Sunday (Minggu = 7)
    expect(convertDateToDayOfWeek('2026-10-18')).toBe(7)
    expect(getDayName(7)).toBe('Minggu')

    expect(formatDateString('2026-10-14T08:30:00Z')).toBe('2026-10-14')
  })

  test(
    'authorized staff can create multiple practice sessions on the same day (multi-session daily roster)',
    async () => {
      const facilitiesA = await listFacilities('A')
      const doctorsA = await listHospitalDoctors('A')

      expect(facilitiesA.length).toBeGreaterThan(0)
      expect(doctorsA.length).toBeGreaterThan(0)

      const samplePoli = facilitiesA[0]
      const sampleDoctor = doctorsA[0]

      // Session 1: Sesi Pagi on Wednesday (day 3)
      const morningSession = await createSchedule(
        'A',
        {
          doctorId: sampleDoctor.id,
          doctorName: sampleDoctor.name,
          facilityId: samplePoli.id,
          facilityName: samplePoli.name,
          facilityIdentifier: samplePoli.identifier,
          dayOfWeek: 3,
          sessionLabel: 'Sesi Pagi',
          sessionCode: 'PAGI',
          startTime: '08:00',
          endTime: '12:00',
          quota: 25,
        },
        'administrasi',
      )

      expect(morningSession.id).toBeDefined()
      expect(morningSession.dayOfWeek).toBe(3)
      expect(morningSession.sessionCode).toBe('PAGI')
      expect(morningSession.quota).toBe(25)

      // Session 2: Sesi Sore on the SAME day (day 3) for the same doctor
      const afternoonSession = await createSchedule(
        'A',
        {
          doctorId: sampleDoctor.id,
          doctorName: sampleDoctor.name,
          facilityId: samplePoli.id,
          facilityName: samplePoli.name,
          facilityIdentifier: samplePoli.identifier,
          dayOfWeek: 3,
          sessionLabel: 'Sesi Sore',
          sessionCode: 'SORE',
          startTime: '13:00',
          endTime: '17:00',
          quota: 15,
        },
        'it',
      )

      expect(afternoonSession.id).toBeDefined()
      expect(afternoonSession.dayOfWeek).toBe(3)
      expect(afternoonSession.sessionCode).toBe('SORE')
      expect(afternoonSession.quota).toBe(15)

      // List schedules on day 3
      const day3Schedules = await listSchedules('A', {
        doctorId: sampleDoctor.id,
        dayOfWeek: 3,
      })

      const sessionCodes = day3Schedules.map((s) => s.sessionCode)
      expect(sessionCodes).toContain('PAGI')
      expect(sessionCodes).toContain('SORE')

      // Cleanup created test sessions
      await deleteSchedule('A', morningSession.id, 'administrasi')
      await deleteSchedule('A', afternoonSession.id, 'it')
    },
    20000,
  )

  test(
    'authorized staff can update doctor, poli, day, session label/code, time, and quota',
    async () => {
      const facilitiesA = await listFacilities('A')
      const doctorsA = await listHospitalDoctors('A')

      const initialPoli = facilitiesA[0]
      const initialDoctor = doctorsA[0]

      const created = await createSchedule(
        'A',
        {
          doctorId: initialDoctor.id,
          facilityId: initialPoli.id,
          dayOfWeek: 1,
          sessionLabel: 'Pagi Reguler',
          sessionCode: 'PAGI',
          startTime: '08:00',
          endTime: '11:00',
          quota: 20,
        },
        'administrasi',
      )

      // Update details: change to day 2 (Selasa), Eksekutif, quota 30
      const updated = await updateSchedule(
        'A',
        created.id,
        {
          dayOfWeek: 2,
          sessionLabel: 'Sore Eksekutif',
          sessionCode: 'EKSEKUTIF',
          startTime: '16:00',
          endTime: '20:00',
          quota: 30,
        },
        'it',
      )

      expect(updated.dayOfWeek).toBe(2)
      expect(updated.sessionLabel).toBe('Sore Eksekutif')
      expect(updated.sessionCode).toBe('EKSEKUTIF')
      expect(updated.startTime).toBe('16:00')
      expect(updated.endTime).toBe('20:00')
      expect(updated.quota).toBe(30)

      // Cleanup
      await deleteSchedule('A', created.id, 'administrasi')
    },
    20000,
  )

  test(
    'unauthorized staff cannot create, update, or delete practitioner schedules',
    async () => {
      const facilitiesA = await listFacilities('A')
      const doctorsA = await listHospitalDoctors('A')

      // 1. Role 'dokter' attempts to create schedule -> rejected with 403
      expect(
        createSchedule(
          'A',
          {
            doctorId: doctorsA[0].id,
            facilityId: facilitiesA[0].id,
            dayOfWeek: 1,
            sessionLabel: 'Pagi',
            sessionCode: 'PAGI',
            startTime: '08:00',
            endTime: '12:00',
            quota: 20,
          },
          'dokter',
        ),
      ).rejects.toThrow(UnauthorizedScheduleError)

      // 2. Role 'perawat' attempts to create -> rejected
      expect(
        createSchedule(
          'A',
          {
            doctorId: doctorsA[0].id,
            facilityId: facilitiesA[0].id,
            dayOfWeek: 1,
            sessionLabel: 'Pagi',
            sessionCode: 'PAGI',
            startTime: '08:00',
            endTime: '12:00',
            quota: 20,
          },
          'perawat',
        ),
      ).rejects.toThrow(UnauthorizedScheduleError)

      // 3. Staf creates valid schedule first
      const schedule = await createSchedule(
        'A',
        {
          doctorId: doctorsA[0].id,
          facilityId: facilitiesA[0].id,
          dayOfWeek: 4,
          sessionLabel: 'Pagi',
          sessionCode: 'PAGI',
          startTime: '08:00',
          endTime: '12:00',
          quota: 20,
        },
        'administrasi',
      )

      // 4. Role 'farmasi' attempts update -> rejected
      expect(
        updateSchedule(
          'A',
          schedule.id,
          {
            quota: 50,
          },
          'farmasi',
        ),
      ).rejects.toThrow(UnauthorizedScheduleError)

      // 5. Unauthenticated (no role) attempts delete -> rejected
      expect(deleteSchedule('A', schedule.id, undefined)).rejects.toThrow(
        UnauthorizedScheduleError,
      )

      // Authorized delete cleans up
      await deleteSchedule('A', schedule.id, 'administrasi')
    },
    20000,
  )

  test(
    'patient can search schedules by date and polyclinic / specialization name without internal code',
    async () => {
      const facilitiesA = await listFacilities('A')
      const doctorsA = await listHospitalDoctors('A')

      // Find Poli Anak
      const poliAnak = facilitiesA.find((f) => f.identifier === 'POLI-ANAK') || facilitiesA[0]
      const doctorAnak =
        doctorsA.find((d) => d.name.toLowerCase().includes('anak')) || doctorsA[0]

      // Create schedule on Wednesday (day 3 = 2026-10-14)
      const scheduleAnak = await createSchedule(
        'A',
        {
          doctorId: doctorAnak.id,
          doctorName: doctorAnak.name,
          facilityId: poliAnak.id,
          facilityName: poliAnak.name,
          facilityIdentifier: poliAnak.identifier,
          dayOfWeek: 3,
          sessionLabel: 'Pagi Spesialis Anak',
          sessionCode: 'PAGI',
          startTime: '09:00',
          endTime: '13:00',
          quota: 20,
        },
        'administrasi',
      )

      // Patient searches with date '2026-10-14' (Wednesday) and query 'anak'
      const resultsBySpecialization = await searchPublicSchedules('A', {
        date: '2026-10-14',
        query: 'anak',
      })

      expect(resultsBySpecialization.length).toBeGreaterThanOrEqual(1)
      const matched = resultsBySpecialization.find((r) => r.id === scheduleAnak.id)
      expect(matched).toBeDefined()
      expect(matched?.doctor.name).toBe(doctorAnak.name)
      expect(matched?.poli.name).toBe(poliAnak.name)
      expect(matched?.session.startTime).toBe('09:00')
      expect(matched?.session.endTime).toBe('13:00')
      expect(matched?.session.quota).toBe(20)

      // Patient searches with query 'spesialis anak' without knowing internal code
      const resultsByLayman = await searchPublicSchedules('A', {
        date: '2026-10-14',
        query: 'spesialis anak',
      })
      expect(resultsByLayman.some((r) => r.id === scheduleAnak.id)).toBe(true)

      // Cleanup
      await deleteSchedule('A', scheduleAnak.id, 'administrasi')
    },
    20000,
  )

  test(
    'enforces strict tenant isolation for schedules and mutations',
    async () => {
      const facilitiesA = await listFacilities('A')
      const doctorsA = await listHospitalDoctors('A')
      const facilitiesB = await listFacilities('B')
      const doctorsB = await listHospitalDoctors('B')

      // Create schedule in Tenant A
      const scheduleA = await createSchedule(
        'A',
        {
          doctorId: doctorsA[0].id,
          facilityId: facilitiesA[0].id,
          dayOfWeek: 5,
          sessionLabel: 'Sesi RS A',
          sessionCode: 'PAGI-A',
          startTime: '08:00',
          endTime: '12:00',
          quota: 15,
        },
        'administrasi',
      )

      // Create schedule in Tenant B
      const scheduleB = await createSchedule(
        'B',
        {
          doctorId: doctorsB[0].id,
          facilityId: facilitiesB[0].id,
          dayOfWeek: 5,
          sessionLabel: 'Sesi RS B',
          sessionCode: 'PAGI-B',
          startTime: '08:00',
          endTime: '12:00',
          quota: 15,
        },
        'administrasi',
      )

      // 1. Tenant A list should NOT contain schedule B
      const listA = await listSchedules('A', { dayOfWeek: 5 })
      expect(listA.some((s) => s.id === scheduleB.id)).toBe(false)
      expect(listA.some((s) => s.id === scheduleA.id)).toBe(true)

      // 2. Tenant B list should NOT contain schedule A
      const listB = await listSchedules('B', { dayOfWeek: 5 })
      expect(listB.some((s) => s.id === scheduleA.id)).toBe(false)
      expect(listB.some((s) => s.id === scheduleB.id)).toBe(true)

      // 3. Public search on Tenant A does not reveal Tenant B schedules
      const searchA = await searchPublicSchedules('A', {
        date: '2026-10-16', // Friday = day 5
      })
      expect(searchA.some((s) => s.id === scheduleB.id)).toBe(false)

      // 4. Cross-tenant mutation: Staff of Tenant A cannot update Tenant B schedule
      expect(
        updateSchedule('A', scheduleB.id, { quota: 99 }, 'administrasi'),
      ).rejects.toThrow(ScheduleNotFoundError)

      // 5. Cross-tenant mutation: Staff of Tenant A cannot delete Tenant B schedule
      expect(deleteSchedule('A', scheduleB.id, 'administrasi')).rejects.toThrow(
        ScheduleNotFoundError,
      )

      // Cleanup
      await deleteSchedule('A', scheduleA.id, 'administrasi')
      await deleteSchedule('B', scheduleB.id, 'administrasi')
    },
    25000,
  )
})
