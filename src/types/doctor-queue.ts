export type DoctorQueueFilters = {
  date?: string
  locationIdentifier?: string
  scheduleId?: string
  sessionCode?: string
  status?:
    | 'planned'
    | 'arrived'
    | 'triaged'
    | 'in-progress'
    | 'onleave'
    | 'finished'
    | 'cancelled'
  patientId?: string
}

export type DoctorQueueSession = {
  id: string
  locationIdentifier: string
  locationName: string
  sessionCode: string
  sessionLabel: string
  startTime: string
  endTime: string
  isActive: boolean
}
