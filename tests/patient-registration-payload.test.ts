import { expect, test } from 'bun:test'

import { toPatientPayload } from '#/services/patient-registration-payload'

test('uses free-text region with required demo administrative codes', () => {
  const payload = toPatientPayload({
    name: 'Jane Doe',
    nik: '3174031002890009',
    gender: 'female',
    birthDate: '1945-11-17',
    phone: '',
    address: 'Jalan Contoh 1',
    region: 'Semolo, Marunda, Surabaya, Jawa Tengah',
    postalCode: '12950',
    healthHistory: '',
    allergyHistory: '',
  })

  expect(payload).toMatchObject({ multipleBirthInteger: 0 })
  expect(payload.address[0]).toEqual({
    use: 'home',
    line: ['Jalan Contoh 1'],
    city: 'Semolo, Marunda, Surabaya, Jawa Tengah',
    postalCode: '12950',
    country: 'ID',
    extension: [
      {
        url: 'https://fhir.kemkes.go.id/r4/StructureDefinition/administrativeCode',
        extension: [
          { url: 'province', valueCode: '31' },
          { url: 'city', valueCode: '3174' },
          { url: 'district', valueCode: '317403' },
          { url: 'village', valueCode: '3174031001' },
        ],
      },
    ],
  })
})
