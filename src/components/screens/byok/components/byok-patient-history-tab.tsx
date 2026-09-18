import * as React from 'react'
import { Clock, HeartPulse, Stethoscope } from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import type { EncounterItem } from '#/services/encounter-api.service'

interface ByokPatientHistoryTabProps {
  encounter: EncounterItem
  historyList: EncounterItem[]
}

export function ByokPatientHistoryTab({
  encounter,
  historyList,
}: ByokPatientHistoryTabProps) {
  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header Info */}
      <div className="flex items-center justify-between p-4 rounded-2xl border border-border/80 bg-card">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
            <HeartPulse className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">
              Riwayat Pemeriksaan: {encounter.patientName}
            </h2>
            <p className="text-xs text-muted-foreground">
              Daftar rekam medis & kunjungan poliklinik sebelumnya
            </p>
          </div>
        </div>
        <Badge
          variant="outline"
          className="text-muted-foreground border-border text-xs font-mono"
        >
          {historyList.length} Kunjungan Tercatat
        </Badge>
      </div>

      {/* History Cards Container */}
      <Card className="border-border/80 bg-card shadow-xs rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-border/70 pb-4 bg-muted/20">
          <CardTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
            <Clock className="size-5 text-primary" />
            List Riwayat Kesehatan Pasien
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border/60">
            {historyList.map((hist, idx) => (
              <div
                key={hist.id || idx}
                className="flex flex-col gap-2 p-5 transition hover:bg-muted/30 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground text-sm">
                      {hist.locationName}
                    </span>
                    {hist.encounterType === 'inpatient' && (
                      <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 text-[10px]">
                        Rawat Inap ({hist.ward || 'VIP'})
                      </Badge>
                    )}
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        hist.status === 'finished'
                          ? 'text-primary border-primary/30 bg-primary/10'
                          : 'text-primary border-primary/30 bg-primary/10'
                      }`}
                    >
                      {hist.status === 'finished' ? 'Selesai' : hist.status}
                    </Badge>
                  </div>

                  {hist.assessment?.diagnosis && (
                    <p className="text-xs font-medium text-foreground">
                      <strong>Diagnosis:</strong> {hist.assessment.diagnosis}
                      {hist.assessment.diagnosisCode && (
                        <span className="ml-1.5 text-xs text-muted-foreground font-mono">
                          ({hist.assessment.diagnosisCode})
                        </span>
                      )}
                    </p>
                  )}

                  {hist.complaint && (
                    <p className="text-xs text-muted-foreground">
                      <strong>Keluhan:</strong> {hist.complaint}
                    </p>
                  )}

                  {/* Vital signs summary */}
                  {hist.assessment &&
                    (hist.assessment.sistole ||
                      hist.assessment.heartRate ||
                      hist.assessment.temperature) && (
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground pt-1 font-mono">
                        {hist.assessment.sistole &&
                          hist.assessment.diastole && (
                            <span>
                              TD:{' '}
                              <strong className="text-foreground">
                                {hist.assessment.sistole}/
                                {hist.assessment.diastole}
                              </strong>{' '}
                              mmHg
                            </span>
                          )}
                        {hist.assessment.heartRate && (
                          <span>
                            HR:{' '}
                            <strong className="text-foreground">
                              {hist.assessment.heartRate}
                            </strong>{' '}
                            bpm
                          </span>
                        )}
                        {hist.assessment.temperature && (
                          <span>
                            Suhu:{' '}
                            <strong className="text-foreground">
                              {hist.assessment.temperature}
                            </strong>{' '}
                            °C
                          </span>
                        )}
                      </div>
                    )}

                  {/* Action summary */}
                  {hist.actionType && hist.actionType !== 'none' && (
                    <div className="text-xs text-primary pt-1 flex items-center gap-1.5">
                      <Stethoscope className="size-3.5" />
                      <span>
                        Tindakan:{' '}
                        <strong>
                          {hist.actionType.replace('_', ' ').toUpperCase()}
                        </strong>
                        {hist.actionType === 'rawat_inap' &&
                          ` - ${hist.ward || 'VIP'}`}
                        {hist.actionType === 'resep_obat' &&
                          ' (Resep Obat Diberikan)'}
                        {hist.actionType === 'rujukan_internal' &&
                          ` (Poli ${String(hist.actionDetails?.targetPoli || '')})`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="text-right text-xs text-muted-foreground sm:shrink-0 font-mono">
                  <div className="flex items-center gap-1 sm:justify-end">
                    <Clock className="size-3.5" />
                    {new Date(hist.periodStart).toLocaleDateString('id-ID', {
                      dateStyle: 'medium',
                    })}
                  </div>
                  <span className="text-[11px] text-muted-foreground/80">
                    {new Date(hist.periodStart).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
