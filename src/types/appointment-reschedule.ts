import { z } from 'zod'

export const publicRescheduleInputSchema = z.object({
  nik: z.string().min(1),
  birthDate: z.string().date(),
  queueNumber: z.string().min(1),
  encounterId: z.string().uuid(),
  targetScheduleId: z.string().uuid(),
  targetBookingDate: z.string().date(),
})

export const staffRescheduleInputSchema = z.object({
  encounterId: z.string().uuid(),
  targetScheduleId: z.string().uuid(),
  targetBookingDate: z.string().date(),
})

export type StaffRescheduleInput = z.infer<typeof staffRescheduleInputSchema>

export type RescheduleActor =
  { type: 'patient' } | { type: 'staff'; userId: string }

export type PublicRescheduleInput = z.infer<typeof publicRescheduleInputSchema>

export class AppointmentRescheduleError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'AppointmentRescheduleError'
  }
}
