import axios from 'axios'

import type { StaffRescheduleInput } from '#/types/appointment-reschedule'
import type { PractitionerSchedule } from '#/types/schedule'

export type StaffReschedulableAppointment = {
  id: string
  patientName: string
  queueNumber: string
  locationName: string
  practitionerName: string | null
  periodStart: string
  bookingDate: string | null
  scheduleId: string | null
}

export type StaffRescheduleResult = {
  id: string
  patientName: string
  queueNumber: string
  locationName: string
  periodStart: string
}

export async function fetchStaffReschedulableAppointments() {
  const response = await axios.get<{
    data: StaffReschedulableAppointment[]
  }>('/api/encounters/staff-reschedule')
  return response.data.data
}

export async function fetchActiveSchedules() {
  const response = await axios.get<{ data: PractitionerSchedule[] }>(
    '/api/schedules',
    { params: { status: 'active' } },
  )
  return response.data.data
}

export async function rescheduleStaffAppointment(input: StaffRescheduleInput) {
  const response = await axios.post<{ data: StaffRescheduleResult }>(
    '/api/encounters/staff-reschedule',
    input,
  )
  return response.data.data
}
