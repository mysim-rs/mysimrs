import { describe, expect, test } from 'bun:test'

import {
  listFacilities,
  listHospitalDoctors,
} from '#/services/facility.service'
import {
  ScheduleNotFoundError,
  UnauthorizedScheduleError,
  createSchedule,
  createScheduleOverride,
  deleteSchedule,
  deleteScheduleOverride,
  listScheduleOverrides,
  searchPublicSchedules,
  updateScheduleOverride,
} from '#/services/schedule.service'

describe('Schedule Override & Replacement Doctor (Issue #3)', () => {
  test('authorized staff can create and update schedule override for tenant session', async () => {
    const facilitiesA = await listFacilities('A')
    const doctorsA = await listHospitalDoctors('A')

    expect(facilitiesA.length).toBeGreaterThan(0)
    expect(doctorsA.length).toBeGreaterThan(1)

    const poli = facilitiesA[0]
    const doctor1 = doctorsA[0]
    const doctor2 = doctorsA[1]

    // Create master schedule for Wednesday (day 3)
    const masterSchedule = await createSchedule(
      'A',
      {
        doctorId: doctor1.id,
        doctorName: doctor1.name,
        facilityId: poli.id,
        facilityName: poli.name,
        facilityIdentifier: poli.identifier,
        dayOfWeek: 3,
        sessionLabel: 'Sesi Pagi',
        sessionCode: 'PAGI-OV1',
        startTime: '08:00',
        endTime: '12:00',
        quota: 20,
      },
      'administrasi',
    )

    try {
      // 1. Create override: change hours and set replacement doctor on 2026-10-14 (Wednesday)
      const override = await createScheduleOverride(
        'A',
        {
          scheduleId: masterSchedule.id,
          overrideDate: '2026-10-14',
          isClosed: false,
          startTime: '09:00',
          endTime: '11:30',
          replacementDoctorId: doctor2.id,
          reason: 'Dokter utama cuti dinas, digantikan dokter mitra',
        },
        'administrasi',
      )

      expect(override.id).toBeDefined()
      expect(override.scheduleId).toBe(masterSchedule.id)
      expect(override.overrideDate).toBe('2026-10-14')
      expect(override.isClosed).toBe(false)
      expect(override.startTime).toBe('09:00')
      expect(override.endTime).toBe('11:30')
      expect(override.replacementDoctorId).toBe(doctor2.id)
      expect(override.replacementDoctorName).toBe(doctor2.name)

      // 2. Update override: change to closed
      const updatedOverride = await updateScheduleOverride(
        'A',
        override.id,
        {
          isClosed: true,
          reason: 'Poli ditutup darurat untuk renovasi',
        },
        'it',
      )

      expect(updatedOverride.isClosed).toBe(true)
      expect(updatedOverride.reason).toBe('Poli ditutup darurat untuk renovasi')

      // 3. List overrides
      const overridesList = await listScheduleOverrides('A', {
        scheduleId: masterSchedule.id,
      })
      expect(overridesList.length).toBeGreaterThanOrEqual(1)
      const found = overridesList.find((o) => o.id === override.id)
      expect(found).toBeDefined()
      expect(found?.isClosed).toBe(true)

      // Clean up override
      await deleteScheduleOverride('A', override.id, 'administrasi')
    } finally {
      await deleteSchedule('A', masterSchedule.id, 'administrasi')
    }
  }, 20000)

  test('closed session override is NOT offered in public search', async () => {
    const facilitiesA = await listFacilities('A')
    const doctorsA = await listHospitalDoctors('A')

    const poli = facilitiesA[0]
    const doctor = doctorsA[0]

    // Wednesday = 3; 2026-10-14 is Wednesday
    const schedule = await createSchedule(
      'A',
      {
        doctorId: doctor.id,
        doctorName: doctor.name,
        facilityId: poli.id,
        facilityName: poli.name,
        facilityIdentifier: poli.identifier,
        dayOfWeek: 3,
        sessionLabel: 'Sesi Siang Tutup',
        sessionCode: 'TUTUP-TEST',
        startTime: '13:00',
        endTime: '16:00',
        quota: 10,
      },
      'administrasi',
    )

    try {
      // Before override: search on 2026-10-14 should find the session
      const beforeSearch = await searchPublicSchedules('A', {
        date: '2026-10-14',
        query: 'TUTUP-TEST',
      })
      expect(beforeSearch.some((s) => s.id === schedule.id)).toBe(true)

      // Create override closing the session on 2026-10-14
      const override = await createScheduleOverride(
        'A',
        {
          scheduleId: schedule.id,
          overrideDate: '2026-10-14',
          isClosed: true,
          reason: 'Dokter cuti tahunan',
        },
        'administrasi',
      )

      // After override: search on 2026-10-14 MUST NOT contain closed session
      const afterSearchSameDate = await searchPublicSchedules('A', {
        date: '2026-10-14',
        query: 'TUTUP-TEST',
      })
      expect(afterSearchSameDate.some((s) => s.id === schedule.id)).toBe(false)

      // Other Wednesday (2026-10-21) still uses master schedule (session is offered)
      const afterSearchOtherDate = await searchPublicSchedules('A', {
        date: '2026-10-21',
        query: 'TUTUP-TEST',
      })
      expect(afterSearchOtherDate.some((s) => s.id === schedule.id)).toBe(true)

      await deleteScheduleOverride('A', override.id, 'administrasi')
    } finally {
      await deleteSchedule('A', schedule.id, 'administrasi')
    }
  }, 20000)

  test('time changes and replacement doctor appear in public search on overridden date only', async () => {
    const facilitiesA = await listFacilities('A')
    const doctorsA = await listHospitalDoctors('A')

    const poli = facilitiesA[0]
    const doctorMain = doctorsA[0]
    const doctorSub = doctorsA[1]

    // Wednesday = 3
    const schedule = await createSchedule(
      'A',
      {
        doctorId: doctorMain.id,
        doctorName: doctorMain.name,
        facilityId: poli.id,
        facilityName: poli.name,
        facilityIdentifier: poli.identifier,
        dayOfWeek: 3,
        sessionLabel: 'Sesi Modifikasi',
        sessionCode: 'MOD-TEST',
        startTime: '08:00',
        endTime: '12:00',
        quota: 15,
      },
      'administrasi',
    )

    try {
      // Create override: change time to 10:00 - 13:00 and replace with doctorSub on 2026-10-14
      const override = await createScheduleOverride(
        'A',
        {
          scheduleId: schedule.id,
          overrideDate: '2026-10-14',
          isClosed: false,
          startTime: '10:00',
          endTime: '13:00',
          replacementDoctorId: doctorSub.id,
          reason: 'Pergeseran jam dan pergantian dokter sementara',
        },
        'administrasi',
      )

      // Search on overridden date (2026-10-14): shows new time and replacement doctor
      const searchOverridden = await searchPublicSchedules('A', {
        date: '2026-10-14',
        query: 'MOD-TEST',
      })
      const foundOverridden = searchOverridden.find((s) => s.id === schedule.id)
      expect(foundOverridden).toBeDefined()
      expect(foundOverridden?.session.startTime).toBe('10:00')
      expect(foundOverridden?.session.endTime).toBe('13:00')
      expect(foundOverridden?.doctor.id).toBe(doctorSub.id)
      expect(foundOverridden?.doctor.name).toBe(doctorSub.name)
      expect(foundOverridden?.isOverridden).toBe(true)
      expect(foundOverridden?.isReplacement).toBe(true)
      expect(foundOverridden?.originalDoctor?.id).toBe(doctorMain.id)

      // Search on next Wednesday (2026-10-21): retains master schedule
      const searchNextWeek = await searchPublicSchedules('A', {
        date: '2026-10-21',
        query: 'MOD-TEST',
      })
      const foundNextWeek = searchNextWeek.find((s) => s.id === schedule.id)
      expect(foundNextWeek).toBeDefined()
      expect(foundNextWeek?.session.startTime).toBe('08:00')
      expect(foundNextWeek?.session.endTime).toBe('12:00')
      expect(foundNextWeek?.doctor.id).toBe(doctorMain.id)
      expect(foundNextWeek?.doctor.name).toBe(doctorMain.name)
      expect(foundNextWeek?.isOverridden).toBeFalsy()

      await deleteScheduleOverride('A', override.id, 'administrasi')
    } finally {
      await deleteSchedule('A', schedule.id, 'administrasi')
    }
  }, 20000)

  test('replacement doctor MUST be from the same tenant and unauthorized staff rejected', async () => {
    const facilitiesA = await listFacilities('A')
    const doctorsA = await listHospitalDoctors('A')
    const doctorsB = await listHospitalDoctors('B')

    const poliA = facilitiesA[0]
    const doctorA = doctorsA[0]
    const doctorB = doctorsB[0]

    const schedule = await createSchedule(
      'A',
      {
        doctorId: doctorA.id,
        doctorName: doctorA.name,
        facilityId: poliA.id,
        facilityName: poliA.name,
        facilityIdentifier: poliA.identifier,
        dayOfWeek: 3,
        sessionLabel: 'Sesi Validasi',
        sessionCode: 'VAL-TEST',
        startTime: '08:00',
        endTime: '12:00',
        quota: 10,
      },
      'administrasi',
    )

    try {
      // 1. Unauthorized staff (dokter, perawat, farmasi) cannot create override
      await expect(
        createScheduleOverride(
          'A',
          {
            scheduleId: schedule.id,
            overrideDate: '2026-10-14',
            isClosed: true,
          },
          'dokter',
        ),
      ).rejects.toThrow(UnauthorizedScheduleError)

      await expect(
        createScheduleOverride(
          'A',
          {
            scheduleId: schedule.id,
            overrideDate: '2026-10-14',
            isClosed: true,
          },
          'perawat',
        ),
      ).rejects.toThrow(UnauthorizedScheduleError)

      // 2. Reject replacement doctor from a different tenant
      await expect(
        createScheduleOverride(
          'A',
          {
            scheduleId: schedule.id,
            overrideDate: '2026-10-14',
            replacementDoctorId: doctorB.id, // Doctor from Tenant B!
          },
          'administrasi',
        ),
      ).rejects.toThrow(/Dokter pengganti wajib dokter pada tenant yang sama/i)

      // 3. Cross-tenant schedule override creation rejected
      await expect(
        createScheduleOverride(
          'B', // Tenant B trying to override Tenant A's schedule
          {
            scheduleId: schedule.id,
            overrideDate: '2026-10-14',
            isClosed: true,
          },
          'administrasi',
        ),
      ).rejects.toThrow(ScheduleNotFoundError)
    } finally {
      await deleteSchedule('A', schedule.id, 'administrasi')
    }
  }, 20000)
})
