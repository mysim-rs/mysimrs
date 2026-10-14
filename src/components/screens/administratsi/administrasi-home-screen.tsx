import {
  ArrowUpRight,
  Building2,
  CalendarClock,
  ClipboardList,
  UsersRound,
} from 'lucide-react'
import { useDispatch } from 'react-redux'

import { Card, CardContent } from '#/components/ui/card'
import { Button } from '#/components/ui/button'
import { PatientRegistrationDialog } from '#/components/patients/patient-registration-dialog'
import { PoliQueueDialog } from '#/components/patients/poli-queue-dialog'
import { logger } from '#/lib/logger'
import {
  openPatientRegistration,
  openPoliQueueRegistration,
  setAdministrasiView,
} from '#/store/app-slice'
import type { AppDispatch } from '#/store/store'

const menuItems = [
  {
    title: 'Daftar Antrian Poli',
    description:
      'Pendaftaran antrian pasien untuk layanan rawat jalan poliklinik',
    icon: Building2,
    accent: 'bg-cyan-50 text-cyan-700 ring-cyan-100',
  },
  {
    title: 'Daftar Pasien',
    description: 'Pendaftaran pasien baru',
    icon: UsersRound,
    accent: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  },
  {
    title: 'Ubah Jadwal Kunjungan',
    description: 'Bantu pasien memindahkan kunjungan yang sudah terdaftar.',
    icon: CalendarClock,
    accent: 'bg-amber-50 text-amber-700 ring-amber-100',
  },
]
export function AdministrasiHomeScreen() {
  const dispatch = useDispatch<AppDispatch>()

  const openRujukan = () => {
    logger.info('administrasi.menu_clicked', { menu: 'rujukan' })
    dispatch(setAdministrasiView('rujukan'))
  }

  const openPatientRegistrationDialog = () => {
    logger.info('administrasi.menu_clicked', { menu: 'pasien' })
    dispatch(openPatientRegistration())
  }

  const openQueueDialog = () => {
    logger.info('administrasi.menu_clicked', { menu: 'antrian_poli' })
    dispatch(openPoliQueueRegistration())
  }

  const openAppointmentReschedule = () => {
    logger.info('administrasi.menu_clicked', { menu: 'reschedule' })
    dispatch(setAdministrasiView('reschedule'))
  }

  return (
    <main
      id="main-content"
      className="min-h-[calc(100vh-4rem)] px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <section className="mb-8 flex flex-col gap-4 rounded-2xl border border-cyan-100 bg-white/80 p-6 shadow-sm backdrop-blur-sm sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-cyan-700">
              Administrasi SIM RS
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Selamat datang di ruang kerja Anda
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              Akses cepat untuk mengelola layanan pendaftaran dan permintaan
              rujukan pasien.
            </p>
          </div>
          <div className="hidden rounded-xl bg-cyan-50 p-4 text-cyan-800 sm:block">
            <ClipboardList className="size-8" aria-hidden="true" />
          </div>
        </section>

        <section aria-labelledby="administrasi-menu-title">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2
                id="administrasi-menu-title"
                className="text-lg font-bold text-slate-950"
              >
                Menu administrasi
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Pilih layanan yang ingin Anda buka.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {menuItems.map((item) => {
              const Icon = item.icon

              return (
                <Card
                  key={item.title}
                  className="group border-slate-200 bg-white/90 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-md"
                >
                  <CardContent className="flex min-h-52 flex-col p-6">
                    <div
                      className={`mb-6 flex size-12 items-center justify-center rounded-xl ring-8 ${item.accent}`}
                    >
                      <Icon className="size-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-950">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {item.description}
                    </p>
                    {item.title === 'Daftar Pasien' ? (
                      <Button
                        type="button"
                        variant="link"
                        className="mt-auto min-h-11 justify-start px-0 pt-6 text-sm font-semibold text-teal-700"
                        onClick={openPatientRegistrationDialog}
                      >
                        Daftarkan pasien
                      </Button>
                    ) : item.title === 'Daftar Antrian Poli' ? (
                      <Button
                        type="button"
                        variant="link"
                        className="mt-auto min-h-11 justify-start px-0 pt-6 text-sm font-semibold text-cyan-700"
                        onClick={openQueueDialog}
                      >
                        Daftar antrian
                      </Button>
                    ) : item.title === 'Ubah Jadwal Kunjungan' ? (
                      <Button
                        type="button"
                        variant="link"
                        className="mt-auto min-h-11 justify-start px-0 pt-6 text-sm font-semibold text-amber-700"
                        onClick={openAppointmentReschedule}
                      >
                        Bantu ubah jadwal
                      </Button>
                    ) : (
                      <span className="mt-auto inline-flex min-h-11 items-center pt-6 text-sm font-semibold text-slate-500">
                        Segera tersedia
                      </span>
                    )}
                  </CardContent>
                </Card>
              )
            })}

            <Card className="group border-cyan-200 bg-linear-to-br from-cyan-700 to-teal-800 text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <CardContent className="flex min-h-52 flex-col p-6">
                <div className="mb-6 flex size-12 items-center justify-center rounded-xl bg-white/15 ring-8 ring-white/5">
                  <ClipboardList className="size-6" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold">Rujukan</h3>
                <p className="mt-2 text-sm leading-6 text-cyan-50">
                  Pantau dan proses permintaan rujukan dari pasien.
                </p>
                <button
                  type="button"
                  className="mt-auto inline-flex min-h-11 items-center gap-2 pt-6 text-left text-sm font-semibold text-white transition-colors hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-cyan-800"
                  onClick={openRujukan}
                >
                  Lihat permintaan{' '}
                  <ArrowUpRight
                    className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </button>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
      <PatientRegistrationDialog />
      <PoliQueueDialog />
    </main>
  )
}
