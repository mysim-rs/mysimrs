import { zodResolver } from '@hookform/resolvers/zod'
import axios from 'axios'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useDispatch, useSelector } from 'react-redux'
import { toast } from 'sonner'

import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { Textarea } from '#/components/ui/textarea'
import { logger } from '#/lib/logger'
import { createPatient } from '#/services/patient-api.service'
import { toPatientPayload } from '#/services/patient-registration-payload'
import {
  closePatientRegistration,
  setPatientRegistrationStep,
} from '#/store/app-slice'
import type { AppDispatch, RootState } from '#/store/store'
import { patientRegistrationSchema } from '#/types/patient-registration'
import type { PatientRegistrationForm } from '#/types/patient-registration'

const defaultValues: PatientRegistrationForm = {
  name: '',
  nik: '',
  gender: 'unknown',
  birthDate: '',
  phone: '',
  address: '',
  region: '',
  postalCode: '',
  healthHistory: '',
  allergyHistory: '',
}

function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.error
    if (typeof message === 'string') return message
  }

  return 'Pendaftaran pasien gagal. Silakan coba lagi.'
}

export function PatientRegistrationDialog() {
  const dispatch = useDispatch<AppDispatch>()
  const { isOpen, step } = useSelector(
    (state: RootState) => state.app.patientRegistration,
  )
  const {
    control,
    register,
    handleSubmit,
    reset,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<PatientRegistrationForm>({
    resolver: zodResolver(patientRegistrationSchema),
    defaultValues,
  })

  useEffect(() => {
    if (!isOpen) reset(defaultValues)
  }, [isOpen, reset])

  const nextStep = async () => {
    const fields =
      step === 1
        ? ([
            'name',
            'nik',
            'gender',
            'birthDate',
            'address',
            'region',
            'postalCode',
          ] as const)
        : step === 2
          ? (['healthHistory'] as const)
          : (['allergyHistory'] as const)
    const valid = await trigger(fields)
    logger.debug('patient_registration.step_validated', { step, valid })
    if (valid && step < 3) {
      dispatch(setPatientRegistrationStep((step + 1) as 2 | 3))
      logger.info('patient_registration.step_changed', { step: step + 1 })
    }
  }

  const submit = async (form: PatientRegistrationForm) => {
    logger.info('patient_registration.started', { step })
    try {
      const result = await createPatient(toPatientPayload(form))
      logger.success('patient_registration.succeeded', {
        patientId: result.data.id,
      })
      toast.success('Pasien berhasil didaftarkan ke SIM RS dan Satu Sehat.')
      dispatch(closePatientRegistration())
    } catch (error) {
      logger.error('patient_registration.failed', {
        error: error instanceof Error ? error.message : String(error),
      })
      toast.error(errorMessage(error))
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) dispatch(closePatientRegistration())
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Daftar pasien baru</DialogTitle>
          <DialogDescription>
            Lengkapi data pasien untuk disimpan di SIM RS dan disinkronkan ke
            Satu Sehat.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 text-sm font-semibold text-teal-700">
          <span>Langkah {step} dari 3</span>
          <div className="h-1 flex-1 rounded-full bg-slate-100">
            <div
              className="h-1 rounded-full bg-teal-600"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit(submit)}>
          {step === 1 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="patient-name">Nama lengkap</Label>
                <Input id="patient-name" {...register('name')} />
                {errors.name ? (
                  <p className="text-xs text-red-600">{errors.name.message}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="patient-nik">NIK</Label>
                <Input
                  id="patient-nik"
                  inputMode="numeric"
                  maxLength={16}
                  {...register('nik')}
                />
                {errors.nik ? (
                  <p className="text-xs text-red-600">{errors.nik.message}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="patient-gender">Jenis kelamin</Label>
                <Controller
                  control={control}
                  name="gender"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="patient-gender">
                        <SelectValue placeholder="Pilih jenis kelamin" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Laki-laki</SelectItem>
                        <SelectItem value="female">Perempuan</SelectItem>
                        <SelectItem value="other">Lainnya</SelectItem>
                        <SelectItem value="unknown">Tidak diketahui</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="patient-birth-date">Tanggal lahir</Label>
                <Input
                  id="patient-birth-date"
                  type="date"
                  {...register('birthDate')}
                />
                {errors.birthDate ? (
                  <p className="text-xs text-red-600">
                    {errors.birthDate.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="patient-phone">Nomor telepon</Label>
                <Input id="patient-phone" type="tel" {...register('phone')} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="patient-address">Alamat</Label>
                <Textarea id="patient-address" {...register('address')} />
                {errors.address ? (
                  <p className="text-xs text-red-600">
                    {errors.address.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="patient-region">Wilayah</Label>
                <Input
                  id="patient-region"
                  placeholder="Kelurahan, kecamatan, kota/kabupaten, provinsi"
                  {...register('region')}
                />
                {errors.region ? (
                  <p className="text-xs text-red-600">
                    {errors.region.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="patient-postal-code">Kode pos</Label>
                <Input
                  id="patient-postal-code"
                  inputMode="numeric"
                  {...register('postalCode')}
                />
                {errors.postalCode ? (
                  <p className="text-xs text-red-600">
                    {errors.postalCode.message}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-2">
              <Label htmlFor="patient-health-history">Riwayat kesehatan</Label>
              <Textarea
                id="patient-health-history"
                className="min-h-36"
                placeholder="Tuliskan riwayat penyakit, operasi, atau kondisi penting. Kosongkan jika tidak ada."
                {...register('healthHistory')}
              />
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-2">
              <Label htmlFor="patient-allergy-history">Riwayat alergi</Label>
              <Textarea
                id="patient-allergy-history"
                className="min-h-36"
                placeholder="Tuliskan alergi obat, makanan, atau lainnya. Kosongkan jika tidak ada."
                {...register('allergyHistory')}
              />
            </div>
          ) : null}

          <DialogFooter>
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  dispatch(setPatientRegistrationStep((step - 1) as 1 | 2))
                }
              >
                Kembali
              </Button>
            ) : null}
            {step < 3 ? (
              <Button type="button" onClick={nextStep}>
                Berikutnya
              </Button>
            ) : (
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Menyimpan...' : 'Submit pendaftaran'}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
