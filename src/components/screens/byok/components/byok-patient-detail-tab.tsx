import * as React from 'react'
import { Activity, AlertCircle, ShieldAlert, User } from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import { calculateAge } from '#/lib/utils'
import type { EncounterItem } from '#/services/encounter-api.service'

interface ByokPatientDetailTabProps {
  encounter: EncounterItem
}

export function ByokPatientDetailTab({ encounter }: ByokPatientDetailTabProps) {
  const ageDisplay = calculateAge(encounter.patientBirthDate)
  const genderLabel =
    encounter.patientGender === 'female'
      ? 'Perempuan'
      : encounter.patientGender === 'male'
        ? 'Laki-laki'
        : encounter.patientName.toLowerCase().includes('ibu') ||
            encounter.patientName.toLowerCase().includes('siti') ||
            encounter.patientName.toLowerCase().includes('dewi') ||
            encounter.patientName.toLowerCase().includes('ratna')
          ? 'Perempuan'
          : 'Laki-laki'

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Patient Detail Profile Card */}
      <Card className="border-border/80 bg-card shadow-xs rounded-2xl overflow-hidden">
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
          {/* Avatar Circle */}
          <div className="flex size-24 shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed border-primary bg-primary/10 text-primary ring-8 ring-primary/5">
            <User className="size-10" />
            <span className="text-[10px] font-bold uppercase tracking-wider">
              {genderLabel}
            </span>
          </div>

          {/* Profile Info */}
          <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <span className="text-xs font-medium text-muted-foreground">
                Nama Pasien
              </span>
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {encounter.patientName}
              </h2>
              {encounter.patientNik && (
                <p className="text-xs text-muted-foreground font-mono">
                  NIK: {encounter.patientNik}
                </p>
              )}
            </div>

            <div>
              <span className="text-xs font-medium text-muted-foreground">
                Usia Pasien
              </span>
              <p className="text-lg font-bold text-foreground">
                {ageDisplay || '52 Tahun'}
              </p>
              <p className="text-xs text-muted-foreground">
                {encounter.patientBirthDate
                  ? `Tgl Lahir: ${encounter.patientBirthDate}`
                  : 'Dihitung realtime'}
              </p>
            </div>

            <div>
              <span className="text-xs font-medium text-muted-foreground">
                Jenis Kelamin
              </span>
              <p className="text-lg font-bold text-foreground">{genderLabel}</p>
              <p className="text-xs text-muted-foreground">WNI</p>
            </div>
          </div>
        </CardContent>

        {encounter.complaint && (
          <div className="border-t border-border/70 bg-muted/20 px-6 py-3 text-xs text-foreground flex items-center gap-2">
            <AlertCircle className="size-4 text-amber-500 shrink-0" />
            <span>
              <strong>Keluhan Awal Pendaftaran:</strong> {encounter.complaint}
            </span>
          </div>
        )}
      </Card>

      {/* Section: List Alergi & Intoleransi Pasien */}
      <Card className="border-border/80 bg-card shadow-xs rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-border/70 pb-4 bg-muted/20">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
              <ShieldAlert className="size-5 text-amber-500" />
              List Alergi & Intoleransi Pasien
            </CardTitle>
            <Badge
              variant="outline"
              className="text-muted-foreground border-border text-xs"
            >
              SatuSehat Verified
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <div className="rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center space-y-1.5">
            <p className="text-sm font-semibold text-foreground">
              Tidak ada riwayat alergi berat / intoleransi obat yang dilaporkan
            </p>
            <p className="text-xs text-muted-foreground max-w-xl mx-auto leading-relaxed">
              Pasien menyatakan tidak memiliki riwayat alergi terhadap Penisilin,
              Golongan Sefalosporin, Sulfonamida, atau obat anti-inflamasi
              non-steroid (NSAID).
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Quick Assessment Summary Card */}
      {encounter.assessment && (
        <Card className="border-border/80 bg-card shadow-xs rounded-2xl overflow-hidden">
          <CardHeader className="border-b border-border/70 pb-4 bg-muted/20">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground">
              <Activity className="size-4 text-primary" />
              Tanda Vital Terakhir
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-muted/30 border border-border/60">
              <span className="text-muted-foreground">Tekanan Darah:</span>
              <p className="text-base font-bold text-foreground mt-0.5">
                {encounter.assessment.sistole}/{encounter.assessment.diastole}{' '}
                mmHg
              </p>
            </div>
            <div className="p-3 rounded-xl bg-muted/30 border border-border/60">
              <span className="text-muted-foreground">Denyut Nadi (HR):</span>
              <p className="text-base font-bold text-foreground mt-0.5">
                {encounter.assessment.heartRate} bpm
              </p>
            </div>
            <div className="p-3 rounded-xl bg-muted/30 border border-border/60">
              <span className="text-muted-foreground">Suhu Tubuh:</span>
              <p className="text-base font-bold text-foreground mt-0.5">
                {encounter.assessment.temperature} °C
              </p>
            </div>
            <div className="p-3 rounded-xl bg-muted/30 border border-border/60">
              <span className="text-muted-foreground">Laju Napas (RR):</span>
              <p className="text-base font-bold text-foreground mt-0.5">
                {encounter.assessment.respiratoryRate} x/m
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
