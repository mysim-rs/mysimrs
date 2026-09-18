import { z } from 'zod'

export const patientRegistrationSchema = z.object({
  name: z.string().trim().min(1, 'Nama pasien wajib diisi.'),
  nik: z
    .string()
    .trim()
    .regex(/^\d{16}$/, 'NIK harus terdiri dari 16 angka.'),
  gender: z.enum(['male', 'female', 'other', 'unknown'], {
    message: 'Jenis kelamin wajib dipilih.',
  }),
  birthDate: z.string().date('Tanggal lahir wajib diisi.'),
  phone: z.string().trim(),
  address: z.string().trim().min(1, 'Alamat wajib diisi.'),
  region: z.string().trim().min(1, 'Wilayah wajib diisi.'),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'Kode pos harus terdiri dari 5 angka.'),
  healthHistory: z.string().trim(),
  allergyHistory: z.string().trim(),
})

export type PatientRegistrationForm = z.infer<typeof patientRegistrationSchema>

export type PatientCreateRequest = {
  resourceType: 'Patient'
  meta: { profile: string[] }
  identifier: Array<{ use: 'official'; system: string; value: string }>
  active: true
  name: Array<{ use: 'official'; text: string }>
  telecom?: Array<{ system: 'phone'; value: string; use: 'mobile' }>
  gender: PatientRegistrationForm['gender']
  birthDate: string
  deceasedBoolean: false
  multipleBirthInteger: 0
  address: Array<{
    use: 'home'
    line: string[]
    city: string
    postalCode: string
    country: 'ID'
    extension: Array<{
      url: string
      extension: Array<{ url: string; valueCode: string }>
    }>
  }>
  communication: Array<{
    language: {
      coding: Array<{
        system: 'urn:ietf:bcp:47'
        code: 'id-ID'
        display: 'Indonesian'
      }>
      text: 'Indonesian'
    }
    preferred: true
  }>
  healthHistory?: string
  allergyHistory?: string
}
