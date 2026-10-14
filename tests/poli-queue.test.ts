import { expect, test } from 'bun:test'
import { and, eq } from 'drizzle-orm'

import { db } from '#/db'
import { encounters, facilities, patients, practitionerSchedules, user } from '#/db/schema'
import { convertDateToDayOfWeek } from '#/helpers/schedule-date.helper'
import { createEncounter, listEncounters } from '#/services/encounter.service'

test('registers patient to poli queue and creates SATUSEHAT Encounter', async () => {
  // Find or create patient with SATUSEHAT ID in Org A
  let [patient] = await db
    .select()
    .from(patients)
    .where(eq(patients.nik, '1221122112211221'))

  if (!patient) {
    [patient] = await db
      .insert(patients)
      .values({
        satusehatOrganization: 'A',
        satusehatId: 'P20396256578',
        nameText: 'Nopal',
        name: [{ text: 'Nopal', use: 'official' }],
        nik: '1221122112211221',
        identifier: [
          { system: 'https://fhir.kemkes.go.id/id/nik', value: '1221122112211221' },
          { system: 'https://fhir.kemkes.go.id/id/ihs-number', value: 'P20396256578' },
        ],
      })
      .returning()
  }

  expect(patient).toBeDefined()
  expect(patient.satusehatId).toBe('P20396256578')

  const todayStr = new Date().toISOString().split('T')[0]
  const dayOfWeek = convertDateToDayOfWeek(todayStr)

  // Ensure active schedule for POLI-UMUM exists on this day
  let [schedule] = await db
    .select()
    .from(practitionerSchedules)
    .where(
      and(
        eq(practitionerSchedules.satusehatOrganization, 'A'),
        eq(practitionerSchedules.facilityIdentifier, 'POLI-UMUM'),
        eq(practitionerSchedules.dayOfWeek, dayOfWeek),
        eq(practitionerSchedules.status, 'active'),
      ),
    )
    .limit(1)

  if (!schedule) {
    const [doc] = await db
      .select()
      .from(user)
      .where(and(eq(user.satusehatOrganization, 'A'), eq(user.role, 'dokter')))
      .limit(1)

    const [fac] = await db
      .select()
      .from(facilities)
      .where(
        and(
          eq(facilities.satusehatOrganization, 'A'),
          eq(facilities.identifier, 'POLI-UMUM'),
        ),
      )
      .limit(1)

    ;[schedule] = await db
      .insert(practitionerSchedules)
      .values({
        satusehatOrganization: 'A',
        doctorId: doc.id,
        doctorName: doc.name,
        facilityId: fac.id,
        facilityName: fac.name,
        facilityIdentifier: fac.identifier,
        dayOfWeek,
        sessionLabel: 'Sesi Pagi',
        sessionCode: 'PAGI',
        startTime: '08:00',
        endTime: '12:00',
        quota: 30,
        status: 'active',
      })
      .returning()
  }

  // Register to Poliklinik Umum with schedule bound booking
  const encounter = await createEncounter('A', {
    patientId: patient.id,
    scheduleId: schedule.id,
    bookingDate: todayStr,
  })
  expect(encounter).toBeDefined()
  expect(encounter.patientName.toLowerCase()).toBe('nopal')
  expect(encounter.locationIdentifier).toBe('POLI-UMUM')
  expect(encounter.status).toBe('planned')
  expect(encounter.queueNumber).toBeTruthy()

  console.log('Encounter created successfully:')
  console.log(`- Queue: ${encounter.queueNumber}`)
  console.log(`- Poliklinik: ${encounter.locationName}`)
  console.log(`- SATUSEHAT ID: ${encounter.satusehatId}`)

  // Verify encounter in list
  const list = await listEncounters('A', { locationIdentifier: 'POLI-UMUM' })
  expect(list.length).toBeGreaterThan(0)
}, 15000)
