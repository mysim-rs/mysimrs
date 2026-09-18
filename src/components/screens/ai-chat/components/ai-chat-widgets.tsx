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
          className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs border border-emerald-300 hover:border-emerald-600 hover:bg-emerald-50 transition active:scale-95 text-left disabled:opacity-50 disabled:cursor-not-allowed"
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
    <div className="w-full rounded-2xl border-2 border-emerald-400 bg-white p-4 text-slate-900 shadow-md space-y-3">
      <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-2.5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Struk Antrian Resmi
          </div>
          <div className="text-xs font-semibold text-slate-600">{hospitalName}</div>
        </div>
        <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-bold text-xs">
          <CheckCircle2 className="mr-1 size-3" /> Terdaftar
        </Badge>
      </div>

      {/* Big Queue Number */}
      <div className="text-center py-2 bg-emerald-50/60 rounded-xl border border-emerald-200">
        <span className="text-xs font-bold uppercase tracking-widest text-slate-500">
          Nomor Antrian
        </span>
        <div className="text-4xl font-extrabold font-mono text-emerald-900 tracking-tight">
          {queueNumber}
        </div>
        <div className="text-xs font-bold text-slate-700 mt-1">{locationName}</div>
      </div>

      {/* Details */}
      <div className="text-xs space-y-1 text-slate-600 pt-1">
        <div className="flex justify-between">
          <span>Nama Pasien:</span>
          <strong className="text-slate-900">{patientName}</strong>
        </div>
        {patientNik !== '' && (
          <div className="flex justify-between">
            <span>NIK:</span>
            <span className="font-mono text-slate-800">{patientNik}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Jadwal:</span>
          <span className="text-slate-800 font-medium">{scheduleDate}</span>
        </div>
      </div>

      {/* Print / Save Action */}
      <div className="pt-2 border-t border-slate-100 flex gap-2">
        <Button
          size="sm"
          onClick={() => onPrintTicket(widgetData)}
          className="w-full rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 gap-1.5 text-xs cursor-pointer"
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
    <div className="w-full rounded-2xl border-2 border-rose-400 bg-rose-50 p-4 text-slate-900 shadow-md space-y-3">
      <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
        <AlertTriangle className="size-5 text-rose-600 shrink-0" />
        Instalasi Gawat Darurat (IGD 24 Jam)
      </div>
      <p className="text-xs text-rose-950 leading-relaxed">
        Harap segera bawa pasien ke IGD terdekat atau hubungi saluran darurat kami:
      </p>
      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <a
          href={`tel:${phone}`}
          className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-rose-700 transition text-center"
        >
          <PhoneCall className="size-4" />
          Panggil Ambulans ({phone})
        </a>
      </div>
    </div>
  )
}
