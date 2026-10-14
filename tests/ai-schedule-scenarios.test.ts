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
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import {
  getOrCreateConversation,
  processAiMessage,
} from '#/services/ai-agent.service'
import {
  createSchedule,
  createScheduleOverride,
  deleteSchedule,
} from '#/services/schedule.service'

describe('AI Agent Doctor Schedule Scenarios (Issue #5 Acceptance Criteria)', () => {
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

  test('answers obgyn doctor schedule with real doctor, poli, hours, quota, and replacement info across varied layman phrases', async () => {
    const doctors = await getDoctor('A')
    const obgynFacility = await getFacility('A', 'POLI-KEBIDANAN')
    const testDate = new Date()
    const testDateStr = formatDateString(testDate)
    const testDayOfWeek = convertDateToDayOfWeek(testDate)
    const uniqueSession = `AI-OBGYN-${Date.now()}`

    const schedule = await createSchedule(
      'A',
      {
        doctorId: doctors[0].id,
        facilityId: obgynFacility.id,
        dayOfWeek: testDayOfWeek,
        sessionLabel: 'Sesi Obgyn Utama',
        sessionCode: uniqueSession,
        startTime: '09:15',
        endTime: '12:45',
        quota: 8,
      },
      'administrasi',
    )

    // Substitute doctor override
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

    const variedObgynPrompts = [
      'apakah ada dokter obgyn yang praktek hari ini?',
      'dokter kandungan yang jaga hari ini ada siapa aja?',
      'saya mau periksa hamil hari ini',
      'jadwal usg kandungan hari ini',
      'siapa dokter spesialis kebidanan hari ini?',
    ]

    try {
      for (const prompt of variedObgynPrompts) {
        const conv = await getOrCreateConversation(undefined, 'A')
        const result = await processAiMessage(conv.id, 'A', prompt)

        expect(result.messages.length).toBeGreaterThan(0)
        const lastMsg = result.messages[result.messages.length - 1]
        expect(lastMsg.role).toBe('assistant')

        // Must return real SIMRS data: poli, real hours, remaining quota
        const content = lastMsg.content.toLowerCase()
        expect(
          content.includes('kebidanan') || content.includes('obgyn'),
        ).toBe(true)
        expect(lastMsg.content).toContain('09:15 - 12:45')
        expect(lastMsg.content).toContain('Sisa Kuota: 8')

        if (overrideId && doctors[1]) {
          expect(lastMsg.content).toContain(doctors[1].name)
          expect(content.includes('pengganti')).toBe(true)
        } else {
          expect(lastMsg.content).toContain(doctors[0].name)
        }

        // Widget options must come from SIMRS session
        expect(lastMsg.widgetType).toBe('quick_chips')
        expect(lastMsg.widgetData?.options).toBeDefined()
        const hasSession = lastMsg.widgetData?.options?.some(
          (opt: any) => opt.scheduleId === schedule.id,
        )
        expect(hasSession).toBe(true)
      }
    } finally {
      if (overrideId) {
        await db.delete(scheduleOverrides).where(eq(scheduleOverrides.id, overrideId))
      }
      await deleteSchedule('A', schedule.id, 'administrasi')
    }
  }, 45000)

  test('answers pediatric (anak) doctor schedule with real doctor, hours, and quota across varied layman phrases', async () => {
    const doctors = await getDoctor('A')
    const anakFacility = await getFacility('A', 'POLI-ANAK')
    const testDate = new Date()
    const testDateStr = formatDateString(testDate)
    const testDayOfWeek = convertDateToDayOfWeek(testDate)
    const uniqueSession = `AI-ANAK-${Date.now()}`

    const schedule = await createSchedule(
      'A',
      {
        doctorId: doctors[0].id,
        facilityId: anakFacility.id,
        dayOfWeek: testDayOfWeek,
        sessionLabel: 'Sesi Siang Anak',
        sessionCode: uniqueSession,
        startTime: '13:15',
        endTime: '16:45',
        quota: 12,
      },
      'administrasi',
    )

    const variedAnakPrompts = [
      'ada dokter anak hari ini?',
      'jadwal spesialis anak hari ini',
      'mau periksa anak sakit hari ini',
      'jadwal imunisasi anak hari ini',
      'dokter pediatri praktek jam berapa hari ini?',
    ]

    try {
      for (const prompt of variedAnakPrompts) {
        const conv = await getOrCreateConversation(undefined, 'A')
        const result = await processAiMessage(conv.id, 'A', prompt)

        expect(result.messages.length).toBeGreaterThan(0)
        const lastMsg = result.messages[result.messages.length - 1]
        expect(lastMsg.role).toBe('assistant')

        // Must return real SIMRS data: poli, real hours, remaining quota
        const content = lastMsg.content.toLowerCase()
        expect(content.includes('anak') || content.includes('pediatri')).toBe(true)
        expect(lastMsg.content).toContain('13:15 - 16:45')
        expect(lastMsg.content).toContain('Sisa Kuota: 12')
        expect(lastMsg.content).toContain(doctors[0].name)

        // Widget options must come from SIMRS session
        expect(lastMsg.widgetType).toBe('quick_chips')
        const hasSession = lastMsg.widgetData?.options?.some(
          (opt: any) => opt.scheduleId === schedule.id,
        )
        expect(hasSession).toBe(true)
      }
    } finally {
      await deleteSchedule('A', schedule.id, 'administrasi')
    }
  }, 45000)

  test('closed or full sessions are not claimed available; absence of schedule answered honestly', async () => {
    const doctors = await getDoctor('A')
    const obgynFacility = await getFacility('A', 'POLI-KEBIDANAN')
    const testDate = new Date()
    const testDateStr = formatDateString(testDate)
    const testDayOfWeek = convertDateToDayOfWeek(testDate)
    const uniqueSession = `FULL-CHECK-${Date.now()}`

    // 1. Create schedule with quota = 1
    const schedule = await createSchedule(
      'A',
      {
        doctorId: doctors[0].id,
        facilityId: obgynFacility.id,
        dayOfWeek: testDayOfWeek,
        sessionLabel: 'Sesi Khusus Penuh',
        sessionCode: uniqueSession,
        startTime: '10:00',
        endTime: '12:00',
        quota: 1,
      },
      'administrasi',
    )

    // Book 1 encounter to exhaust quota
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
        sessionCode: uniqueSession,
        locationId: obgynFacility.id,
        locationIdentifier: 'POLI-KEBIDANAN',
        locationName: obgynFacility.name,
        queueNumber: `KEB-F-01`,
      })
      .returning()

    try {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'jadwal dokter kandungan hari ini',
      )

      const lastMsg = result.messages[result.messages.length - 1]
      // Full session is explicitly flagged as KUOTA PENUH and sisa kuota: 0
      expect(lastMsg.content).toContain('[KUOTA PENUH]')
      expect(lastMsg.content).toContain('Sisa kuota: 0')
    } finally {
      await db.delete(encounters).where(eq(encounters.id, enc.id))
      await deleteSchedule('A', schedule.id, 'administrasi')
    }

    // 2. Absence of schedule answered honestly
    const conv2 = await getOrCreateConversation(undefined, 'A')
    const emptyResult = await processAiMessage(
      conv2.id,
      'A',
      'jadwal dokter bedah saraf tanggal 2026-10-25',
    )
    const emptyMsg = emptyResult.messages[emptyResult.messages.length - 1]
    expect(emptyMsg.content.toLowerCase()).toContain('tidak ditemukan')
  }, 45000)

  test('answers and session options only originate from patient tenant (tenant isolation)', async () => {
    const docsA = await getDoctor('A')
    const docsB = await getDoctor('B')
    const facA = await getFacility('A', 'POLI-ANAK')
    const facB = await getFacility('B', 'POLI-ANAK')

    const testDate = new Date()
    const testDateStr = formatDateString(testDate)
    const testDayOfWeek = convertDateToDayOfWeek(testDate)

    const schedA = await createSchedule(
      'A',
      {
        doctorId: docsA[0].id,
        facilityId: facA.id,
        dayOfWeek: testDayOfWeek,
        sessionLabel: 'Sesi Anak Tenant A',
        sessionCode: `ISO-A-${Date.now()}`,
        startTime: '08:00',
        endTime: '11:00',
        quota: 10,
      },
      'administrasi',
    )

    const schedB = await createSchedule(
      'B',
      {
        doctorId: docsB[0].id,
        facilityId: facB.id,
        dayOfWeek: testDayOfWeek,
        sessionLabel: 'Sesi Anak Tenant B',
        sessionCode: `ISO-B-${Date.now()}`,
        startTime: '14:00',
        endTime: '17:00',
        quota: 10,
      },
      'administrasi',
    )

    try {
      // Patient in Tenant A asks about doctor schedule
      const convA = await getOrCreateConversation(undefined, 'A')
      const resultA = await processAiMessage(
        convA.id,
        'A',
        'jadwal dokter anak hari ini',
      )

      const lastMsgA = resultA.messages[resultA.messages.length - 1]
      // Must contain Tenant A session, MUST NOT contain Tenant B session
      expect(lastMsgA.content).toContain('Sesi Anak Tenant A')
      expect(lastMsgA.content).not.toContain('Sesi Anak Tenant B')
      expect(lastMsgA.widgetData?.options?.some((o: any) => o.scheduleId === schedA.id)).toBe(true)
      expect(lastMsgA.widgetData?.options?.some((o: any) => o.scheduleId === schedB.id)).toBe(false)
    } finally {
      await deleteSchedule('A', schedA.id, 'administrasi')
      await deleteSchedule('B', schedB.id, 'administrasi')
    }
  }, 45000)
})
