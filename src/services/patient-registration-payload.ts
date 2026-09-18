import type {
  PatientCreateRequest,
  PatientRegistrationForm,
} from '#/types/patient-registration'

const profile = 'https://fhir.kemkes.go.id/r4/StructureDefinition/Patient'
const nikSystem = 'https://fhir.kemkes.go.id/id/nik'
const demoAdministrativeCode: PatientCreateRequest['address'][number]['extension'][number] =
  {
    url: 'https://fhir.kemkes.go.id/r4/StructureDefinition/administrativeCode',
    extension: [
      { url: 'province', valueCode: '31' },
      { url: 'city', valueCode: '3174' },
      { url: 'district', valueCode: '317403' },
      { url: 'village', valueCode: '3174031001' },
    ],
  }

export function toPatientPayload(
  form: PatientRegistrationForm,
): PatientCreateRequest {
  return {
    resourceType: 'Patient',
    meta: { profile: [profile] },
    identifier: [{ use: 'official', system: nikSystem, value: form.nik }],
    active: true,
    name: [{ use: 'official', text: form.name }],
    telecom: form.phone
      ? [{ system: 'phone', value: form.phone, use: 'mobile' }]
      : undefined,
    gender: form.gender,
    birthDate: form.birthDate,
    deceasedBoolean: false,
    multipleBirthInteger: 0,
    address: [
      {
        use: 'home',
        line: [form.address],
        city: form.region,
        postalCode: form.postalCode,
        country: 'ID',
        // ponytail: fixed demo codes; replace with region lookup for production
        extension: [demoAdministrativeCode],
      },
    ],
    communication: [
      {
        language: {
          coding: [
            {
              system: 'urn:ietf:bcp:47',
              code: 'id-ID',
              display: 'Indonesian',
            },
          ],
          text: 'Indonesian',
        },
        preferred: true,
      },
    ],
    ...(form.healthHistory ? { healthHistory: form.healthHistory } : {}),
    ...(form.allergyHistory ? { allergyHistory: form.allergyHistory } : {}),
  }
}
