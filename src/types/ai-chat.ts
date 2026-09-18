export type ChatMessageDto = {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  widgetType?: 'queue_ticket' | 'doctor_schedule' | 'emergency_alert' | 'quick_chips' | 'patient_form' | null
  widgetData?: Record<string, any> | null
  createdAt: string
}

export type ConversationState = {
  step?:
    | 'greeting'
    | 'triage'
    | 'nik_input'
    | 'self_registration'
    | 'select_poli'
    | 'select_schedule'
    | 'confirm_booking'
    | 'inpatient_verification'
  patientId?: string
  patientNik?: string
  patientName?: string
  patientBirthDate?: string
  patientGender?: string
  selectedPoli?: string
  selectedPoliName?: string
  selectedSchedule?: string
  complaint?: string
}
