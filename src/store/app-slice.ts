import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'

import { formatDateString } from '#/helpers/schedule-date.helper'
import type { DoctorQueueSession } from '#/types/doctor-queue'

type AppStatus = 'idle' | 'loading' | 'ready' | 'error'
export type AdministrasiView = 'home' | 'rujukan' | 'reschedule'
export type PatientRegistrationStep = 1 | 2 | 3

export type DoctorQueueState = {
  selectedPoli: string
  queueDate: string
  selectedScheduleId: string
  availableSessions: DoctorQueueSession[]
}

type AppState = {
  status: AppStatus
  administrasiView: AdministrasiView
  patientRegistration: {
    isOpen: boolean
    step: PatientRegistrationStep
  }
  poliQueueRegistration: {
    isOpen: boolean
  }
  doctorQueue: DoctorQueueState
}

const initialState: AppState = {
  status: 'idle',
  administrasiView: 'home',
  patientRegistration: { isOpen: false, step: 1 },
  poliQueueRegistration: { isOpen: false },
  doctorQueue: {
    selectedPoli: 'ALL',
    queueDate: formatDateString(new Date()),
    selectedScheduleId: '',
    availableSessions: [],
  },
}

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    setStatus: (state, action: PayloadAction<AppStatus>) => {
      state.status = action.payload
    },
    setAdministrasiView: (state, action: PayloadAction<AdministrasiView>) => {
      state.administrasiView = action.payload
    },
    openPatientRegistration: (state) => {
      state.patientRegistration.isOpen = true
      state.patientRegistration.step = 1
    },
    closePatientRegistration: (state) => {
      state.patientRegistration.isOpen = false
      state.patientRegistration.step = 1
    },
    setPatientRegistrationStep: (
      state,
      action: PayloadAction<PatientRegistrationStep>,
    ) => {
      state.patientRegistration.step = action.payload
    },
    openPoliQueueRegistration: (state) => {
      state.poliQueueRegistration.isOpen = true
    },
    closePoliQueueRegistration: (state) => {
      state.poliQueueRegistration.isOpen = false
    },
    setDoctorQueueState: (
      state,
      action: PayloadAction<Partial<DoctorQueueState>>,
    ) => {
      state.doctorQueue = { ...state.doctorQueue, ...action.payload }
    },
  },
})

export const {
  setStatus,
  setAdministrasiView,
  openPatientRegistration,
  closePatientRegistration,
  setPatientRegistrationStep,
  openPoliQueueRegistration,
  closePoliQueueRegistration,
  setDoctorQueueState,
} = appSlice.actions
export const appReducer = appSlice.reducer
