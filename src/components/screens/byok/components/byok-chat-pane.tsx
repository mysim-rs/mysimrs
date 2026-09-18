import * as React from 'react'

import type { EncounterItem } from '#/services/encounter-api.service'
import type {
  CenterDocTab,
  ChatSession,
  ClinicalCardData,
  QuickReplyOption,
} from '../types'
import { ByokChatHeader } from './chat/byok-chat-header'
import { ByokChatInput } from './chat/byok-chat-input'
import { ByokChatMessages } from './chat/byok-chat-messages'

interface ByokChatPaneProps {
  chatWidth: number
  chats: ChatSession[]
  activeChatId: string
  setActiveChatId: (id: string) => void
  editingChatId: string | null
  setEditingChatId: (id: string | null) => void
  editingTitle: string
  setEditingTitle: (title: string) => void
  onSaveRename: () => void
  onStartRename: (chat: ChatSession) => void
  onAddNewChat: () => void
  onDeleteChat: (id: string, e: React.MouseEvent) => void
  onOpenHistory: () => void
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
  inputValue: string
  setInputValue: (val: string) => void
  onSendMessage: () => void
  skillTagActive: boolean
  setSkillTagActive: (active: boolean) => void
  mentionedPatient: EncounterItem | null
  setMentionedPatient: (patient: EncounterItem | null) => void
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  chatTabsRef: React.RefObject<HTMLDivElement | null>
}

export function ByokChatPane({
  chatWidth,
  chats,
  activeChatId,
  setActiveChatId,
  editingChatId,
  setEditingChatId,
  editingTitle,
  setEditingTitle,
  onSaveRename,
  onStartRename,
  onAddNewChat,
  onDeleteChat,
  onOpenHistory,
  onOpenDocTab,
  onSelectQuickReply,
  onExecuteClinicalAction,
  onExecutePharmacyRevision,
  onExecuteReferralRevision,
  inputValue,
  setInputValue,
  onSendMessage,
  skillTagActive,
  setSkillTagActive,
  mentionedPatient,
  setMentionedPatient,
  textareaRef,
  chatTabsRef,
}: ByokChatPaneProps) {
  const activeChat = chats.find((c) => c.id === activeChatId) || chats[0]

  return (
    <aside
      style={{ width: `${chatWidth}px` }}
      className="shrink-0 border-l border-border/80 bg-card/60 backdrop-blur-xs flex flex-col overflow-hidden transition-[width] duration-75 ease-out"
    >
      <ByokChatHeader
        chats={chats}
        activeChatId={activeChatId}
        setActiveChatId={setActiveChatId}
        editingChatId={editingChatId}
        setEditingChatId={setEditingChatId}
        editingTitle={editingTitle}
        setEditingTitle={setEditingTitle}
        onSaveRename={onSaveRename}
        onStartRename={onStartRename}
        onAddNewChat={onAddNewChat}
        onDeleteChat={onDeleteChat}
        onOpenHistory={onOpenHistory}
        chatTabsRef={chatTabsRef}
      />

      <ByokChatMessages
        activeChat={activeChat}
        onOpenDocTab={onOpenDocTab}
        onSelectQuickReply={onSelectQuickReply}
        onExecuteClinicalAction={onExecuteClinicalAction}
        onExecutePharmacyRevision={onExecutePharmacyRevision}
        onExecuteReferralRevision={onExecuteReferralRevision}
      />

      <ByokChatInput
        inputValue={inputValue}
        setInputValue={setInputValue}
        onSendMessage={onSendMessage}
        skillTagActive={skillTagActive}
        setSkillTagActive={setSkillTagActive}
        mentionedPatient={mentionedPatient}
        setMentionedPatient={setMentionedPatient}
        textareaRef={textareaRef}
      />
    </aside>
  )
}
