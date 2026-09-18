import { AlertTriangle, CheckCircle2, PhoneCall, Printer } from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { getValidTicketText, getFormattedTicketDate } from '../utils/ticket-utils'

interface QuickChipsWidgetProps {
  chips: string[]
  onSelectChip: (chip: string) => void
  disabled?: boolean
}

export function QuickChipsWidget({
  chips,
  onSelectChip,
  disabled,
}: QuickChipsWidgetProps) {
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {chips.map((chip, idx) => (
        <button
          key={idx}
          type="button"
          onClick={() => onSelectChip(chip)}
          disabled={disabled}
          className="rounded-xl bg-card hover:bg-primary/10 border border-border hover:border-primary/40 text-foreground hover:text-primary px-3 py-1.5 text-xs font-semibold shadow-2xs transition active:scale-95 text-left disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {chip}
        </button>
      ))}
    </div>
  )
}

interface QueueTicketWidgetProps {
  widgetData: Record<string, any>
  defaultHospitalName: string
  onPrintTicket: (data: Record<string, any>) => void
}

export function QueueTicketWidget({
  widgetData,
  defaultHospitalName,
  onPrintTicket,
}: QueueTicketWidgetProps) {
  const hospitalName = String(widgetData.hospitalName || defaultHospitalName)
  const queueNumber = getValidTicketText(widgetData.queueNumber, '001')
  const locationName = getValidTicketText(
    widgetData.locationName || widgetData.poliName,
    'Poliklinik',
  )
  const patientName = getValidTicketText(widgetData.patientName, 'Pasien')
  const patientNik = getValidTicketText(widgetData.patientNik, '')
  const scheduleDate = getFormattedTicketDate(widgetData)

  return (
    <div className="w-full rounded-2xl border-2 border-primary/30 bg-card/95 backdrop-blur-xs p-4 text-card-foreground shadow-md space-y-3">
      <div className="flex items-center justify-between border-b border-dashed border-border/80 pb-2.5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
            Struk Antrian Resmi
          </div>
          <div className="text-xs font-semibold text-muted-foreground">{hospitalName}</div>
        </div>
        <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-bold text-xs">
          <CheckCircle2 className="mr-1 size-3" /> Terdaftar
        </Badge>
      </div>

      {/* Big Queue Number */}
      <div className="text-center py-2.5 bg-primary/5 rounded-xl border border-primary/20">
        <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Nomor Antrian
        </span>
        <div className="text-4xl font-extrabold font-mono text-primary tracking-tight">
          {queueNumber}
        </div>
        <div className="text-xs font-semibold text-foreground mt-0.5">{locationName}</div>
      </div>

      {/* Details */}
      <div className="text-xs space-y-1.5 text-muted-foreground pt-1">
        <div className="flex justify-between">
          <span>Nama Pasien:</span>
          <strong className="text-foreground font-semibold">{patientName}</strong>
        </div>
        {patientNik !== '' && (
          <div className="flex justify-between">
            <span>NIK:</span>
            <span className="font-mono text-foreground">{patientNik}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Jadwal:</span>
          <span className="text-foreground font-medium">{scheduleDate}</span>
        </div>
      </div>

      {/* Print / Save Action */}
      <div className="pt-2 border-t border-border/60 flex gap-2">
        <Button
          size="sm"
          onClick={() => onPrintTicket(widgetData)}
          className="w-full rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-1.5 text-xs cursor-pointer shadow-xs"
        >
          <Printer className="size-3.5" /> Cetak / Simpan Struk
        </Button>
      </div>
    </div>
  )
}

interface EmergencyAlertWidgetProps {
  widgetData: Record<string, any>
}

export function EmergencyAlertWidget({ widgetData }: EmergencyAlertWidgetProps) {
  const phone = String(widgetData.emergencyPhone || '119')

  return (
    <div className="w-full rounded-2xl border-2 border-destructive/40 bg-destructive/10 p-4 text-foreground shadow-md space-y-3">
      <div className="flex items-center gap-2 text-destructive font-bold text-sm">
        <AlertTriangle className="size-5 shrink-0" />
        Instalasi Gawat Darurat (IGD 24 Jam)
      </div>
      <p className="text-xs text-foreground/90 leading-relaxed">
        Harap segera bawa pasien ke IGD terdekat atau hubungi saluran darurat kami:
      </p>
      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <a
          href={`tel:${phone}`}
          className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-destructive px-4 py-2.5 text-xs font-bold text-destructive-foreground shadow-xs hover:bg-destructive/90 transition text-center"
        >
          <PhoneCall className="size-4" />
          Panggil Ambulans ({phone})
        </a>
      </div>
    </div>
  )
}
