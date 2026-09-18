import { expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'

import { db } from '#/db'
import { encounters, patients } from '#/db/schema'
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

  // Register to Poliklinik Umum
  const encounter = await createEncounter('A', {
    patientId: patient.id,
    locationIdentifier: 'POLI-UMUM',
  })

  expect(encounter).toBeDefined()
  expect(encounter.patientName.toLowerCase()).toBe('nopal')
  expect(encounter.locationIdentifier).toBe('POLI-UMUM')
  expect(encounter.status).toBe('arrived')
  expect(encounter.queueNumber).toBeTruthy()

  console.log('Encounter created successfully:')
  console.log(`- Queue: ${encounter.queueNumber}`)
  console.log(`- Poliklinik: ${encounter.locationName}`)
  console.log(`- SATUSEHAT ID: ${encounter.satusehatId}`)

  // Verify encounter in list
  const list = await listEncounters('A', { locationIdentifier: 'POLI-UMUM' })
  expect(list.length).toBeGreaterThan(0)
}, 15000)
