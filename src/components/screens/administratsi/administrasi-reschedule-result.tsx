import { Card, CardContent } from '#/components/ui/card'
import type { StaffRescheduleResult } from '#/services/appointment-reschedule-api.service'

export function AdministrasiRescheduleResult({
  result,
}: {
  result: StaffRescheduleResult
}) {
  return (
    <Card className="border-emerald-200 bg-emerald-50">
      <CardContent className="p-5">
        <p className="font-semibold text-emerald-900">
          Kunjungan berhasil dipindahkan
        </p>
        <p className="mt-1 text-sm text-emerald-800">
          {result.patientName} • {result.locationName}
        </p>
        <p className="mt-2 text-lg font-bold text-emerald-950">
          Nomor antrean baru: {result.queueNumber}
        </p>
        <p className="text-sm text-emerald-800">
          {new Date(result.periodStart).toLocaleString('id-ID')}
        </p>
      </CardContent>
    </Card>
  )
}
