import * as React from 'react'

import { ScrollArea } from '#/components/ui/scroll-area'
import { TooltipProvider } from '#/components/ui/tooltip'

import { ByokCenterTabs } from './components/byok-center-tabs'
import { ByokChatPane } from './components/byok-chat-pane'
import { ByokDocViewerTab } from './components/byok-doc-viewer-tab'
import { ByokFileExplorer } from './components/byok-file-explorer'
import { ByokHeader } from './components/byok-header'
import { ByokHistoryDialog } from './components/byok-history-dialog'
import { ByokNotificationDetailTab } from './components/byok-notification-detail-tab'
import { ByokNotificationList } from './components/byok-notification-list'
import { ByokPasienPoliTab } from './components/byok-pasien-poli-tab'
import { ByokPatientDetailTab } from './components/byok-patient-detail-tab'
import { ByokPatientHistoryTab } from './components/byok-patient-history-tab'
import { ByokSidebar } from './components/byok-sidebar'
import { useByokState } from './hooks/use-byok-state'

export interface ByokScreenProps {
  poliId?: string
}

export function ByokScreen({ poliId }: ByokScreenProps = {}) {
  const {
    activeSidebarView,
    setActiveSidebarView,
    isDarkMode,
    toggleDarkMode,
    activeTabId,
    setActiveTabId,
    centerTabs,
    encountersList,
    notifications,
    setNotifications,
    unreadCount,
    chats,
    activeChatId,
    setActiveChatId,
    editingChatId,
    setEditingChatId,
    editingTitle,
    setEditingTitle,
    isHistoryOpen,
    setIsHistoryOpen,
    chatWidth,
    setChatWidth,
    inputValue,
    setInputValue,
    isThinking,
    mentionedPatient,
    setMentionedPatient,
    textareaRef,
    chatTabsRef,
    centerTabsRef,
    handleMouseDown,
    handleCenterTabsWheel,
    handleOpenDocTab,
    handleCloseTab,
    handlePeriksaPasien,
    handleOpenNotification,
    handleAddNewChat,
    handleDeleteChat,
    handleStartRename,
    handleSaveRename,
    handleSendMessage,
    handleSelectQuickReply,
    handleExecuteClinicalAction,
    handleExecutePharmacyRevision,
    handleExecuteReferralRevision,
    reloadEncounters,
    selectedPoli,
    setSelectedPoli,
    queueDate,
    setQueueDate,
    selectedScheduleId,
    setSelectedScheduleId,
    availableSessions,
    availablePoliList,
  } = useByokState(poliId)

  const currentPatientTab = centerTabs.find((t) => t.id === activeTabId)
  const currentNotif = notifications.find((n) => n.id === activeTabId)

  // File explorer displays open documents (empty initially, only List Pasien tab is open)
  const openedDocFiles = React.useMemo(() => {
    return centerTabs
      .filter((t) => t.id !== 'notebook')
      .map((t) => ({
        id: t.id,
        title: t.title,
        iconType: t.iconType,
        fileName: t.fileName,
        badge: t.badge,
        contentId: t.contentId,
      }))
  }, [centerTabs])

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground font-sans select-none antialiased">
        {/* TOP NAVBAR */}
        <ByokHeader
          isDarkMode={isDarkMode}
          toggleDarkMode={toggleDarkMode}
          selectedPoli={selectedPoli}
        />

        {/* MAIN WORKSPACE BODY */}
        <div className="flex flex-1 overflow-hidden">
          {/* 1. LEFTMOST ICON STRIP */}
          <ByokSidebar
            activeSidebarView={activeSidebarView}
            setActiveSidebarView={setActiveSidebarView}
            unreadCount={unreadCount}
          />

          {/* 2. LEFT SIDEBAR PANEL */}
          <aside className="w-60 shrink-0 border-r border-border/80 bg-card/60 backdrop-blur-xs flex flex-col transition-colors">
            {activeSidebarView === 'notifications' ? (
              <ByokNotificationList
                notifications={notifications}
                unreadCount={unreadCount}
                onMarkAllAsRead={() =>
                  setNotifications((prev) =>
                    prev.map((n) => ({ ...n, read: true })),
                  )
                }
                onOpenNotification={handleOpenNotification}
              />
            ) : (
              <ByokFileExplorer
                activeTabId={activeTabId}
                onOpenDocTab={handleOpenDocTab}
                files={openedDocFiles}
              />
            )}
          </aside>

          {/* 3. CENTER PANEL */}
          <main className="flex-1 flex flex-col overflow-hidden bg-background min-w-0 transition-colors">
            <ByokCenterTabs
              tabs={centerTabs}
              activeTabId={activeTabId}
              onSelectTab={setActiveTabId}
              onCloseTab={handleCloseTab}
              onWheel={handleCenterTabsWheel}
              centerTabsRef={centerTabsRef}
            />

            {/* Center Content Scroll Area */}
            <ScrollArea className="flex-1 p-6 text-foreground">
              {activeTabId.startsWith('notif-') && currentNotif && (
                <ByokNotificationDetailTab notification={currentNotif} />
              )}

              {activeTabId === 'notebook' && (
                <ByokPasienPoliTab
                  encounters={encountersList}
                  onPeriksaPasien={handlePeriksaPasien}
                  selectedPoli={selectedPoli}
                  onPoliChange={setSelectedPoli}
                  availablePoliList={availablePoliList}
                  availableSessions={availableSessions}
                  queueDate={queueDate}
                  onQueueDateChange={setQueueDate}
                  selectedScheduleId={selectedScheduleId}
                  onScheduleChange={setSelectedScheduleId}
                  onReload={reloadEncounters}
                  onOpenDocTab={handleOpenDocTab}
                />
              )}

              {activeTabId.startsWith('pasien-detail-') &&
                currentPatientTab?.patientData && (
                  <ByokPatientDetailTab
                    encounter={currentPatientTab.patientData}
                  />
                )}

              {activeTabId.startsWith('pasien-history-') &&
                currentPatientTab?.patientData && (
                  <ByokPatientHistoryTab
                    encounter={currentPatientTab.patientData}
                    historyList={
                      currentPatientTab.historyData || [
                        currentPatientTab.patientData,
                      ]
                    }
                  />
                )}

              <ByokDocViewerTab activeTabId={activeTabId} />
            </ScrollArea>
          </main>

          {/* RESIZABLE SPLITTER */}
          {chatWidth > 0 && (
            <div
              onMouseDown={handleMouseDown}
              onDoubleClick={() => setChatWidth(430)}
              className="w-1.5 cursor-col-resize hover:bg-primary active:bg-primary bg-border/80 transition-colors z-20 shrink-0 group relative select-none"
              title="Drag untuk mengubah lebar chat panel (Double-click untuk reset ke 430px)"
            >
              <div className="absolute inset-y-0 -left-1 -right-1 cursor-col-resize" />
              <div className="h-8 w-1 rounded-full bg-muted-foreground/40 group-hover:bg-primary absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 transition-colors pointer-events-none" />
            </div>
          )}

          {/* 4. RIGHT CHAT PANEL */}
          {chatWidth > 0 && (
            <ByokChatPane
              chatWidth={chatWidth}
              chats={chats}
              activeChatId={activeChatId}
              setActiveChatId={setActiveChatId}
              editingChatId={editingChatId}
              setEditingChatId={setEditingChatId}
              editingTitle={editingTitle}
              setEditingTitle={setEditingTitle}
              onSaveRename={handleSaveRename}
              onStartRename={handleStartRename}
              onAddNewChat={handleAddNewChat}
              onDeleteChat={handleDeleteChat}
              onOpenHistory={() => setIsHistoryOpen(true)}
              onOpenDocTab={handleOpenDocTab}
              inputValue={inputValue}
              setInputValue={setInputValue}
              isThinking={isThinking}
              onSendMessage={handleSendMessage}
              onSelectQuickReply={handleSelectQuickReply}
              onExecuteClinicalAction={handleExecuteClinicalAction}
              onExecutePharmacyRevision={handleExecutePharmacyRevision}
              onExecuteReferralRevision={handleExecuteReferralRevision}
              mentionedPatient={mentionedPatient}
              setMentionedPatient={setMentionedPatient}
              textareaRef={textareaRef}
              chatTabsRef={chatTabsRef}
            />
          )}
        </div>

        {/* CHAT HISTORY MODAL */}
        <ByokHistoryDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          chats={chats}
          activeChatId={activeChatId}
          onSelectChat={setActiveChatId}
          onDeleteChat={handleDeleteChat}
          onAddNewChat={handleAddNewChat}
        />
      </div>
    </TooltipProvider>
  )
}
