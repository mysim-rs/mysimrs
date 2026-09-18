import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronRight,
  Eye,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Terminal,
  User,
} from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '#/components/ui/message-scroller'
import type { CenterDocTab, ChatSession, ClinicalCardData, QuickReplyOption } from '../../types'

interface ByokChatMessagesProps {
  activeChat: ChatSession
  onOpenDocTab: (tabDef: Omit<CenterDocTab, 'canClose'>) => void
  onSelectQuickReply?: (reply: QuickReplyOption) => void
  onExecuteClinicalAction?: (card: ClinicalCardData) => void
  onExecutePharmacyRevision?: (
    encounterId: string,
    patientName: string,
    revisedPrescription: string,
  ) => void
  onExecuteReferralRevision?: (
    encounterId: string,
    patientName: string,
    targetHospital: string,
    targetPoli: string,
    schedule: string,
    reason?: string,
  ) => void
}

export function ByokChatMessages({
  activeChat,
  onOpenDocTab,
  onSelectQuickReply,
  onExecuteClinicalAction,
  onExecutePharmacyRevision,
  onExecuteReferralRevision,
}: ByokChatMessagesProps) {
  return (
    <div className="relative flex-1 overflow-hidden flex flex-col">
      <MessageScrollerProvider autoScroll defaultScrollPosition="last-anchor">
        <MessageScroller className="flex-1">
          <MessageScrollerViewport>
            <MessageScrollerContent>
              {activeChat.messages.length === 0 ? (
                <div className="h-48 flex flex-col items-center justify-center text-center text-muted-foreground gap-2.5 my-auto p-4">
                  <div className="p-3 rounded-full bg-primary/10 text-primary">
                    <MessageSquare className="size-6" />
                  </div>
                  <p className="text-xs font-semibold text-foreground">
                    Belum ada pesan di {activeChat.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground max-w-xs leading-relaxed">
                    Ketik pertanyaan klinis atau instruksi analisis di bawah
                    untuk memulai sesi ini.
                  </p>
                </div>
              ) : (
                activeChat.messages.map((msg) => (
                  <MessageScrollerItem
                    key={msg.id}
                    messageId={msg.id}
                    scrollAnchor={msg.role === 'user'}
                  >
                    {msg.role === 'user' ? (
                      <div className="rounded-2xl bg-primary/15 border border-primary/25 p-3.5 text-xs text-foreground space-y-2 shadow-xs">
                        {msg.patientMention && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/20 border border-primary/30 text-primary text-xs font-semibold">
                            <User className="size-3" />
                            <span>@{msg.patientMention}</span>
                          </div>
                        )}
                        {msg.skills && msg.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.skills.map((s, idx) => (
                              <div
                                key={idx}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-primary/20 text-primary text-[11px] font-medium"
                              >
                                <Sparkles className="size-3" />
                                <span>{s}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        <p className="whitespace-pre-line text-xs leading-relaxed font-medium">
                          {msg.content}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {msg.reasoning && (
                          <button
                            type="button"
                            className="flex items-center gap-1 text-muted-foreground hover:text-foreground text-xs transition cursor-pointer font-medium"
                          >
                            <ChevronRight className="size-3" />
                            <span>{msg.reasoning}</span>
                          </button>
                        )}

                        {/* Execution step cards */}
                        {msg.steps?.map((step, idx) => (
                          <div
                            key={idx}
                            onClick={() => {
                              if (
                                step.type === 'decision' ||
                                step.type === 'method' ||
                                step.type === 'observation' ||
                                step.type === 'reflection'
                              ) {
                                onOpenDocTab({
                                  id: 'notebook',
                                  title: 'Lab Notebook',
                                  iconType: 'notebook',
                                  fileName: 'lab_notebook.ipynb',
                                  badge: 'NOTEBOOK',
                                  contentId: 'notebook',
                                })
                              } else if (step.type === 'write') {
                                onOpenDocTab({
                                  id: 'metodologi',
                                  title: 'metodologi_subjek_...',
                                  iconType: 'markdown',
                                  fileName:
                                    'metodologi_subjek_pengumpulan_analisis_bp.md',
                                  badge: 'MARKDOWN',
                                  contentId: 'metodologi',
                                })
                              }
                            }}
                            className="rounded-xl border border-border/80 bg-card hover:border-primary/50 hover:bg-muted/30 px-3.5 py-2.5 flex items-center justify-between text-xs cursor-pointer transition shadow-xs group"
                            title="Klik untuk menampilkan preview di tab tengah"
                          >
                            <div className="flex items-center gap-2 truncate pr-2">
                              {step.type === 'decision' ? (
                                <Sparkles className="size-3.5 text-amber-500 shrink-0 group-hover:scale-110 transition-transform" />
                              ) : step.type === 'observation' ? (
                                <Eye className="size-3.5 text-cyan-500 shrink-0 group-hover:scale-110 transition-transform" />
                              ) : step.type === 'reflection' ? (
                                <RotateCcw className="size-3.5 text-purple-500 shrink-0 group-hover:scale-110 transition-transform" />
                              ) : step.type === 'method' ? (
                                <BookOpen className="size-3.5 text-blue-500 shrink-0 group-hover:scale-110 transition-transform" />
                              ) : (
                                <Terminal className="size-3.5 text-primary shrink-0 group-hover:scale-110 transition-transform" />
                              )}
                              <span className="text-foreground font-semibold shrink-0">
                                {step.title}
                              </span>
                              <span className="text-muted-foreground truncate font-mono text-[11px]">
                                {step.detail}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {step.status === 'failed' ? (
                                <AlertCircle className="size-3.5 text-destructive" />
                              ) : step.status === 'retry' ? (
                                <RotateCcw className="size-3.5 text-amber-500" />
                              ) : (
                                <Check className="size-3.5 text-primary" />
                              )}
                              {step.viewLink && (
                                <span className="text-[11px] text-muted-foreground group-hover:text-primary underline decoration-muted-foreground/40 group-hover:decoration-primary">
                                  {step.viewLink}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}

                        {/* Text synthesis */}
                        <div className="text-muted-foreground text-xs space-y-2.5 pt-1 leading-relaxed">
                          {msg.content && (
                            <p className="text-foreground/90">{msg.content}</p>
                          )}

                          {msg.blockedFile && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenDocTab({
                                    id: 'metodologi',
                                    title: 'metodologi_subjek_...',
                                    iconType: 'markdown',
                                    fileName:
                                      'metodologi_subjek_pengumpulan_analisis_bp.md',
                                    badge: 'MARKDOWN',
                                    contentId: 'metodologi',
                                  })
                                }
                                className="font-mono bg-muted/60 hover:bg-muted border border-border px-2 py-0.5 rounded-md text-foreground text-[11px] transition text-left cursor-pointer"
                                title="Klik untuk membuka file di panel tengah"
                              >
                                {msg.blockedFile}
                              </button>
                              <Badge
                                variant="secondary"
                                className="h-4 px-1.5 text-[10px] rounded"
                              >
                                [blocked]
                              </Badge>
                            </div>
                          )}

                          {msg.summaryTitle && (
                            <p className="font-semibold text-foreground">
                              {msg.summaryTitle}
                            </p>
                          )}

                          {msg.bulletPoints && (
                            <div className="space-y-1.5 text-muted-foreground">
                              {msg.bulletPoints.map((bp, bpIdx) => (
                                <p key={bpIdx}>
                                  <strong className="text-foreground">
                                    {bp.label}:
                                  </strong>{' '}
                                  {bp.text}
                                </p>
                              ))}
                            </div>
                          )}

                          {/* Quick Reply Chips */}
                          {msg.quickReplies && msg.quickReplies.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-2">
                              {msg.quickReplies.map((qr, qrIdx) => (
                                <button
                                  key={qrIdx}
                                  type="button"
                                  onClick={() => onSelectQuickReply?.(qr)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary px-2.5 py-1 text-xs font-semibold transition cursor-pointer shadow-2xs active:scale-95"
                                >
                                  <span>{qr.label}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Structured Clinical SOAP Action Card */}
                          {msg.clinicalCard && (
                            <div className="mt-3 rounded-xl border-2 border-primary/40 bg-card p-3.5 space-y-3 shadow-md">
                              <div className="flex items-center justify-between border-b border-border/70 pb-2">
                                <div className="font-bold text-xs text-foreground flex items-center gap-1.5">
                                  <span className="size-2 rounded-full bg-primary animate-pulse" />
                                  Rekam Medis & SATUSEHAT ({msg.clinicalCard.patientName})
                                </div>
                                <Badge variant="outline" className="text-[10px] font-mono border-primary/30 text-primary">
                                  {msg.clinicalCard.queueNumber}
                                </Badge>
                              </div>

                              <div className="grid grid-cols-2 gap-2 text-[11px] bg-muted/40 p-2 rounded-lg border border-border/60">
                                <div>
                                  <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Tanda Vital (LOINC)</span>
                                  <span className="font-medium text-foreground">
                                    {msg.clinicalCard.sistole}/{msg.clinicalCard.diastole} mmHg • {msg.clinicalCard.heartRate} bpm • {msg.clinicalCard.temperature}°C
                                  </span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Diagnosis (ICD-10)</span>
                                  <span className="font-bold text-primary">
                                    {msg.clinicalCard.diagnosisCode} - {msg.clinicalCard.diagnosis}
                                  </span>
                                </div>
                              </div>

                              {msg.clinicalCard.prescription && (
                                <div className="text-[11px] bg-primary/5 p-2 rounded-lg border border-primary/20">
                                  <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Resep Obat (KFA / Farmasi)</span>
                                  <p className="font-mono text-xs text-foreground whitespace-pre-line mt-0.5">
                                    {msg.clinicalCard.prescription}
                                  </p>
                                </div>
                              )}

                              {msg.clinicalCard.actionType !== 'none' && msg.clinicalCard.actionType !== 'resep_obat' && (
                                <div className="text-[11px] bg-sky-500/10 p-2 rounded-lg border border-sky-500/20">
                                  <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Tindakan Medis / Rujukan</span>
                                  <p className="text-xs text-foreground font-medium mt-0.5">
                                    {msg.clinicalCard.actionType === 'rujukan_internal' && `Rujuk Internal ke ${msg.clinicalCard.actionDetails?.targetPoli} (${msg.clinicalCard.actionDetails?.referralReason})`}
                                    {msg.clinicalCard.actionType === 'rujukan_eksternal' && `Rujuk Eksternal ke ${msg.clinicalCard.actionDetails?.targetHospital} (${msg.clinicalCard.actionDetails?.targetPoli})`}
                                    {msg.clinicalCard.actionType === 'rawat_inap' && `Rawat Inap: ${msg.clinicalCard.actionDetails?.ward} (${msg.clinicalCard.actionDetails?.room})`}
                                  </p>
                                </div>
                              )}

                              <div className="pt-1 flex items-center justify-end">
                                {msg.clinicalCard.isExecuted ? (
                                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/30">
                                    <Check className="size-3.5" />
                                    <span>Tersinkron ke SIMRS & SATUSEHAT</span>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onExecuteClinicalAction?.(msg.clinicalCard!)}
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold text-xs hover:bg-primary/90 transition shadow-sm cursor-pointer active:scale-95"
                                  >
                                    <Sparkles className="size-3.5" />
                                    <span>Simpan & Sinkronkan ke SATUSEHAT</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Pharmacy Revise Card */}
                          {msg.pharmacyReviseCard && (
                            <div className="mt-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-2 text-xs">
                              <div className="font-bold text-amber-500 flex items-center gap-1.5">
                                <span>⚠️ Kendala Farmasi: {msg.pharmacyReviseCard.patientName}</span>
                              </div>
                              <p className="text-muted-foreground text-[11px]">
                                Pesan Apoteker: <strong className="text-foreground">"{msg.pharmacyReviseCard.issueMessage}"</strong>
                              </p>
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onExecutePharmacyRevision?.(
                                      msg.pharmacyReviseCard!.encounterId,
                                      msg.pharmacyReviseCard!.patientName,
                                      msg.pharmacyReviseCard!.revisedPrescription || '',
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] transition cursor-pointer"
                                >
                                  Kirim Revisi Resep ke Farmasi
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </MessageScrollerItem>
                ))
              )}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>
    </div>
  )
}
