import {
  Brain,
  Check,
  ChevronDown,
  MessageSquare,
  Sparkles,
  User,
} from 'lucide-react'
import { Streamdown } from 'streamdown'

import { Badge } from '#/components/ui/badge'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '#/components/ui/message-scroller'
import type {
  CenterDocTab,
  ChatSession,
  ClinicalCardData,
  QuickReplyOption,
} from '../../types'

interface ByokChatMessagesProps {
  activeChat: ChatSession
  isThinking?: boolean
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
  isThinking = false,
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
                activeChat.messages.map((msg) => {
                  const thinkingText =
                    msg.thinking ||
                    (msg.steps && msg.steps.length > 0
                      ? msg.steps
                          .map((s) => `• ${s.title}\n  ↳ ${s.detail}`)
                          .join('\n\n')
                      : msg.reasoning || '')

                  return (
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
                          <p className="whitespace-pre-line text-xs leading-relaxed font-medium">
                            {msg.content}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {/* Collapsible Thinking Process Buffer */}
                          {thinkingText && (
                            <details className="group rounded-xl border border-border/70 bg-muted/30 overflow-hidden text-xs transition-all">
                              <summary className="flex items-center justify-between px-3 py-2 cursor-pointer font-medium select-none text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted/60 transition">
                                <div className="flex items-center gap-1.5">
                                  <Brain className="size-3.5 text-primary animate-pulse" />
                                  <span className="font-semibold text-foreground/90">
                                    Thinking Process
                                  </span>
                                  {msg.steps && msg.steps.length > 0 && (
                                    <span className="text-[10px] text-muted-foreground font-mono">
                                      ({msg.steps.length} steps)
                                    </span>
                                  )}
                                </div>
                                <ChevronDown className="size-3.5 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                              </summary>
                              <div className="p-3 border-t border-border/50 bg-background/50 space-y-1.5 font-mono text-[11px] text-muted-foreground leading-relaxed whitespace-pre-line select-text">
                                {thinkingText}
                              </div>
                            </details>
                          )}

                          {/* Text synthesis with Rich Markdown */}
                          <div className="text-muted-foreground text-xs space-y-2.5 pt-0.5 leading-relaxed">
                            {msg.content && (
                              <div className="streamdown-content text-foreground/95 text-xs leading-relaxed space-y-2 [&_p]:my-1.5 [&_strong]:text-foreground [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_li]:my-0.5 [&_blockquote]:border-l-2 [&_blockquote]:border-primary/40 [&_blockquote]:pl-2.5 [&_blockquote]:italic [&_blockquote]:text-muted-foreground [&_code]:font-mono [&_code]:bg-muted/70 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_pre]:p-2.5 [&_pre]:bg-muted/50 [&_pre]:rounded-lg [&_pre]:overflow-x-auto">
                                <Streamdown mode="static">
                                  {msg.content}
                                </Streamdown>
                              </div>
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
                            {msg.quickReplies &&
                              msg.quickReplies.length > 0 && (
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
                                    Rekam Medis & SATUSEHAT (
                                    {msg.clinicalCard.patientName})
                                  </div>
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] font-mono border-primary/30 text-primary"
                                  >
                                    {msg.clinicalCard.queueNumber}
                                  </Badge>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-[11px] bg-muted/40 p-2 rounded-lg border border-border/60">
                                  <div>
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">
                                      Tanda Vital (LOINC)
                                    </span>
                                    <span className="font-medium text-foreground">
                                      {msg.clinicalCard.sistole}/
                                      {msg.clinicalCard.diastole} mmHg •{' '}
                                      {msg.clinicalCard.heartRate} bpm •{' '}
                                      {msg.clinicalCard.temperature}°C
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">
                                      Diagnosis (ICD-10)
                                    </span>
                                    <span className="font-bold text-primary">
                                      {msg.clinicalCard.diagnosisCode} -{' '}
                                      {msg.clinicalCard.diagnosis}
                                    </span>
                                  </div>
                                </div>

                                {msg.clinicalCard.prescription && (
                                  <div className="text-[11px] bg-primary/5 p-2 rounded-lg border border-primary/20">
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">
                                      Resep Obat (KFA / Farmasi)
                                    </span>
                                    <p className="font-mono text-xs text-foreground whitespace-pre-line mt-0.5">
                                      {msg.clinicalCard.prescription}
                                    </p>
                                  </div>
                                )}

                                {msg.clinicalCard.actionType !== 'none' &&
                                  msg.clinicalCard.actionType !==
                                    'resep_obat' && (
                                    <div className="text-[11px] bg-sky-500/10 p-2 rounded-lg border border-sky-500/20">
                                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">
                                        Tindakan Medis / Rujukan
                                      </span>
                                      <p className="text-xs text-foreground font-medium mt-0.5">
                                        {msg.clinicalCard.actionType ===
                                          'rujukan_internal' &&
                                          `Rujuk Internal ke ${msg.clinicalCard.actionDetails?.targetPoli} (${msg.clinicalCard.actionDetails?.referralReason})`}
                                        {msg.clinicalCard.actionType ===
                                          'rujukan_eksternal' &&
                                          `Rujuk Eksternal ke ${msg.clinicalCard.actionDetails?.targetHospital} (${msg.clinicalCard.actionDetails?.targetPoli})`}
                                        {msg.clinicalCard.actionType ===
                                          'rawat_inap' &&
                                          `Rawat Inap: ${msg.clinicalCard.actionDetails?.ward} (${msg.clinicalCard.actionDetails?.room})`}
                                      </p>
                                    </div>
                                  )}

                                <div className="pt-1 flex items-center justify-end">
                                  {msg.clinicalCard.isExecuted ? (
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/30">
                                      <Check className="size-3.5" />
                                      <span>
                                        Tersinkron ke SIMRS & SATUSEHAT
                                      </span>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onExecuteClinicalAction?.(
                                          msg.clinicalCard!,
                                        )
                                      }
                                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold text-xs hover:bg-primary/90 transition shadow-sm cursor-pointer active:scale-95"
                                    >
                                      <Sparkles className="size-3.5" />
                                      <span>
                                        Simpan & Sinkronkan ke SATUSEHAT
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Pharmacy Revise Card */}
                            {msg.pharmacyReviseCard && (
                              <div className="mt-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-2 text-xs">
                                <div className="font-bold text-amber-500 flex items-center gap-1.5">
                                  <span>
                                    ⚠️ Kendala Farmasi:{' '}
                                    {msg.pharmacyReviseCard.patientName}
                                  </span>
                                </div>
                                <p className="text-muted-foreground text-[11px]">
                                  Pesan Apoteker:{' '}
                                  <strong className="text-foreground">
                                    "{msg.pharmacyReviseCard.issueMessage}"
                                  </strong>
                                </p>
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onExecutePharmacyRevision?.(
                                        msg.pharmacyReviseCard!.encounterId,
                                        msg.pharmacyReviseCard!.patientName,
                                        msg.pharmacyReviseCard!
                                          .revisedPrescription || '',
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
                  )
                })
              )}

              {isThinking && (
                <div className="space-y-2 py-1 animate-in fade-in duration-200">
                  <div className="rounded-2xl border border-primary/30 bg-primary/10 p-3.5 text-xs text-foreground flex items-center justify-between shadow-2xs">
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="size-4 text-primary animate-pulse shrink-0" />
                      <span className="font-semibold text-foreground flex items-center gap-1.5 text-xs">
                        Dokter AI sedang berpikir & menganalisis
                        <span className="inline-flex items-center gap-1 ml-1">
                          <span className="size-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]"></span>
                          <span className="size-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]"></span>
                          <span className="size-1.5 rounded-full bg-primary animate-bounce"></span>
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>
    </div>
  )
}
