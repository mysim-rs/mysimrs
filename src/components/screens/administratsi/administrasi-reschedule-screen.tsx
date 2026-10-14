import axios from 'axios'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, CalendarClock, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

import { AdministrasiRescheduleResult } from './administrasi-reschedule-result'
import { Button } from '#/components/ui/button'
import { Card, CardContent } from '#/components/ui/card'
import { Label } from '#/components/ui/label'
import { MAX_ADVANCE_BOOKING_DAYS } from '#/constants/booking'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import { logger } from '#/lib/logger'
import { broadcastQueueUpdate } from '#/lib/realtime-events'
import {
  fetchActiveSchedules,
  fetchStaffReschedulableAppointments,
  rescheduleStaffAppointment,
} from '#/services/appointment-reschedule-api.service'
import { setAdministrasiView } from '#/store/app-slice'
import type {
  StaffReschedulableAppointment,
  StaffRescheduleResult,
} from '#/services/appointment-reschedule-api.service'
import type { AppDispatch } from '#/store/store'

export function AdministrasiRescheduleScreen({
  dispatch,
}: {
  dispatch: AppDispatch
}) {
  const [appointments, setAppointments] = useState<
    StaffReschedulableAppointment[]
  >([])
  const [schedules, setSchedules] = useState<
    Awaited<ReturnType<typeof fetchActiveSchedules>>
  >([])
  const [selectedEncounterId, setSelectedEncounterId] = useState('')
  const [targetBookingDate, setTargetBookingDate] = useState('')
  const [targetScheduleId, setTargetScheduleId] = useState('')
  const [result, setResult] = useState<StaffRescheduleResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const today = formatDateString(new Date())
  const lastAllowedDate = new Date()
  lastAllowedDate.setDate(lastAllowedDate.getDate() + MAX_ADVANCE_BOOKING_DAYS)
  const maximumDate = formatDateString(lastAllowedDate)
  const targetSchedules = useMemo(() => {
    if (!targetBookingDate) return []
    const dayOfWeek = convertDateToDayOfWeek(targetBookingDate)
    return schedules.filter((schedule) => schedule.dayOfWeek === dayOfWeek)
  }, [schedules, targetBookingDate])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [nextAppointments, activeSchedules] = await Promise.all([
        fetchStaffReschedulableAppointments(),
        fetchActiveSchedules(),
      ])
      setAppointments(nextAppointments)
      setSchedules(activeSchedules)
      logger.debug('appointment.reschedule_dashboard_data_loaded', {
        appointmentCount: nextAppointments.length,
        scheduleCount: activeSchedules.length,
      })
    } catch {
      logger.error('appointment.reschedule_dashboard_data_failed')
      toast.error('Gagal memuat kunjungan atau sesi tujuan')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    logger.info('appointment.reschedule_dashboard_opened')
    void loadData()
  }, [loadData])

  const goBack = () => {
    logger.info('appointment.reschedule_dashboard_back_clicked')
    dispatch(setAdministrasiView('home'))
  }

  const handleDateChange = (date: string) => {
    setTargetBookingDate(date)
    setTargetScheduleId('')
    setResult(null)
    logger.debug('appointment.reschedule_target_date_selected')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const appointment = appointments.find(
      (item) => item.id === selectedEncounterId,
    )
    if (!appointment || !targetScheduleId || !targetBookingDate) {
      toast.error('Pilih kunjungan, tanggal, dan sesi tujuan')
      return
    }

    setSubmitting(true)
    setResult(null)
    logger.info('appointment.reschedule_dashboard_submitted', {
      encounterId: appointment.id,
      targetScheduleId,
    })
    try {
      const replacement = await rescheduleStaffAppointment({
        encounterId: appointment.id,
        targetScheduleId,
        targetBookingDate,
      })
      setResult(replacement)
      setSelectedEncounterId('')
      setTargetScheduleId('')
      broadcastQueueUpdate({
        type: 'QUEUE_CREATED',
        encounterId: replacement.id,
        patientName: replacement.patientName,
      })
      logger.success('appointment.reschedule_dashboard_completed', {
        previousEncounterId: appointment.id,
        encounterId: replacement.id,
        queueNumber: replacement.queueNumber,
      })
      toast.success(
        `Kunjungan dipindahkan. Nomor antrean baru: ${replacement.queueNumber}`,
      )
      await loadData()
    } catch (error) {
      logger.error('appointment.reschedule_dashboard_failed', {
        encounterId: appointment.id,
      })
      const responseMessage = axios.isAxiosError<{ error?: string }>(error)
        ? error.response?.data.error
        : undefined
      toast.error(
        responseMessage ?? 'Kunjungan tidak dapat dipindahkan saat ini',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main
      id="main-content"
      className="min-h-[calc(100vh-4rem)] bg-slate-50/50 px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" size="sm" onClick={goBack}>
            <ArrowLeft className="mr-2 size-4" /> Kembali
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-2 size-4 ${loading ? 'animate-spin' : ''}`}
            />
            Segarkan
          </Button>
        </div>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="space-y-6 p-6 sm:p-8">
            <header className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
                <CalendarClock className="size-6" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-2xl font-bold text-slate-950">
                  Bantu Ubah Jadwal Kunjungan
                </h1>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Pilih kunjungan berstatus planned dan sesi tujuan. Aturan
                  batas tiga jam dan kuota tetap berlaku.
                </p>
              </div>
            </header>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="reschedule-encounter">Kunjungan pasien</Label>
                <select
                  id="reschedule-encounter"
                  className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={selectedEncounterId}
                  onChange={(event) => {
                    setSelectedEncounterId(event.target.value)
                    setResult(null)
                    logger.debug('appointment.reschedule_encounter_selected')
                  }}
                  required
                  disabled={loading || appointments.length === 0}
                >
                  <option value="" disabled>
                    {loading
                      ? 'Memuat kunjungan...'
                      : appointments.length === 0
                        ? 'Tidak ada kunjungan yang dapat dipindahkan'
                        : 'Pilih kunjungan'}
                  </option>
                  {appointments.map((appointment) => (
                    <option key={appointment.id} value={appointment.id}>
                      {appointment.patientName} • {appointment.queueNumber} •{' '}
                      {appointment.locationName} •{' '}
                      {new Date(appointment.periodStart).toLocaleString(
                        'id-ID',
                      )}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="reschedule-target-date">Tanggal tujuan</Label>
                  <input
                    id="reschedule-target-date"
                    type="date"
                    min={today}
                    max={maximumDate}
                    value={targetBookingDate}
                    onChange={(event) => handleDateChange(event.target.value)}
                    required
                    className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reschedule-target-session">Sesi tujuan</Label>
                  <select
                    id="reschedule-target-session"
                    className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={targetScheduleId}
                    onChange={(event) => {
                      setTargetScheduleId(event.target.value)
                      setResult(null)
                      logger.debug(
                        'appointment.reschedule_target_session_selected',
                      )
                    }}
                    required
                    disabled={
                      !targetBookingDate || targetSchedules.length === 0
                    }
                  >
                    <option value="" disabled>
                      {!targetBookingDate
                        ? 'Pilih tanggal terlebih dahulu'
                        : targetSchedules.length === 0
                          ? 'Tidak ada sesi aktif pada tanggal ini'
                          : 'Pilih sesi tujuan'}
                    </option>
                    {targetSchedules.map((schedule) => (
                      <option key={schedule.id} value={schedule.id}>
                        {schedule.facilityName} • {schedule.sessionLabel} •{' '}
                        {schedule.startTime}–{schedule.endTime} •{' '}
                        {schedule.doctorName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={loading || submitting || appointments.length === 0}
                >
                  {submitting ? 'Memindahkan...' : 'Pindahkan kunjungan'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {result && <AdministrasiRescheduleResult result={result} />}
      </div>
    </main>
  )
}
