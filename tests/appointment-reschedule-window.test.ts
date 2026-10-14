import { describe, expect, test } from 'bun:test'

import { formatDateString } from '#/helpers/schedule-date.helper'
import { reschedulePublicAppointment } from '#/services/appointment-reschedule.service'

describe('appointment reschedule advance window', () => {
  test('rejects target dates beyond H+7 before reading patient data', async () => {
    const targetDate = new Date()
    targetDate.setDate(targetDate.getDate() + 8)

    await expect(
      reschedulePublicAppointment('A', {
        nik: '0000000000000000',
        birthDate: '1990-01-02',
        queueNumber: 'UMU-01',
        encounterId: '00000000-0000-4000-8000-000000000000',
        targetScheduleId: '00000000-0000-4000-8000-000000000001',
        targetBookingDate: formatDateString(targetDate),
      }),
    ).rejects.toThrow('Tanggal booking di luar rentang H-0 sampai H+7')
  })
})
