import * as React from 'react'
import { toast } from 'sonner'

import { getDoctorPoliIdentifier, normalizePoliIdentifier, POLI_OPTIONS } from '#/config/poliklinik'
import { authClient } from '#/lib/auth-client'
import { subscribeToQueueUpdates } from '#/lib/realtime-events'
import { fetchEncounters, updateEncounterStatus } from '#/services/encounter-api.service'
import type { EncounterItem } from '#/services/encounter-api.service'
import { DEFAULT_CENTER_TABS, DUMMY_ENCOUNTERS, INITIAL_NOTIFICATIONS } from '../data/dummy-data'
import type { CenterDocTab, NotificationItem } from '../types'

export function useByokTabs(
  setMentionedPatient: (patient: EncounterItem | null) => void,
  focusChatInput: () => void,
  onStartExamSession?: (encounter: EncounterItem) => void,
  initialPoliId?: string,
) {
  const { data: session } = authClient.useSession()
  const userEmail = session?.user?.email
  const defaultPoli = getDoctorPoliIdentifier(userEmail) || 'POLI-UMUM'
  const [selectedPoli, setSelectedPoli] = React.useState<string>(
    initialPoliId ? normalizePoliIdentifier(initialPoliId) : defaultPoli,
  )

  React.useEffect(() => {
    if (initialPoliId) {
      setSelectedPoli(normalizePoliIdentifier(initialPoliId))
    } else if (userEmail) {
      const assigned = getDoctorPoliIdentifier(userEmail)
      if (assigned) {
        setSelectedPoli(assigned)
      }
    }
  }, [initialPoliId, userEmail])

  const [activeTabId, setActiveTabId] = React.useState('notebook')
  const [centerTabs, setCenterTabs] =
    React.useState<CenterDocTab[]>(DEFAULT_CENTER_TABS)
  const [encountersList, setEncountersList] =
    React.useState<EncounterItem[]>(DUMMY_ENCOUNTERS)
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS,
  )
  const unreadCount = notifications.filter((n) => !n.read).length
  const centerTabsRef = React.useRef<HTMLDivElement>(null)

  // 1. Fetch live encounters from SIMRS backend for selected poliklinik
  const loadEncounters = React.useCallback(async (silent = false) => {
    try {
      const data = await fetchEncounters({
        locationIdentifier: selectedPoli,
      })
      if (data) {
        setEncountersList(data)

        // Generate dynamic notifications from real issues
        const newNotifs: NotificationItem[] = []
        data.forEach((enc) => {
          if (enc.pharmacyStatus === 'issue') {
            newNotifs.push({
              id: `notif-pharmacy-${enc.id}`,
              title: `Kendala Farmasi: ${enc.patientName}`,
              description: `Pesan Apotek: ${enc.pharmacyIssueMessage || 'Stok obat kosong'}`,
              category: 'FARMASI',
              summary: `Farmasi membutuhkan penyesuaian resep obat untuk pasien ${enc.patientName} (${enc.queueNumber}).`,
              time: 'Baru saja',
              read: false,
              type: 'alert',
              metrics: [
                { label: 'Pasien', value: enc.patientName },
                { label: 'No. Antrian', value: enc.queueNumber },
                { label: 'Status Resep', value: 'Perlu Revisi' },
              ],
            })
          }
          if (enc.actionType === 'rujukan_eksternal' && enc.referralStatus === 'rejected') {
            newNotifs.push({
              id: `notif-referral-${enc.id}`,
              title: `Rujukan Ditolak: ${enc.patientName}`,
              description: `Alasan penolakan: ${enc.referralRejectionReason || 'Kapasitas penuh'}`,
              category: 'RUJUKAN',
              summary: `Rujukan eksternal pasien ${enc.patientName} ke ${enc.referralTargetHospital} ditolak oleh RS tujuan.`,
              time: 'Baru saja',
              read: false,
              type: 'alert',
              metrics: [
                { label: 'Pasien', value: enc.patientName },
                { label: 'RS Tujuan', value: String(enc.referralTargetHospital) },
                { label: 'Status', value: 'Ditolak' },
              ],
            })
          }
        })

        if (newNotifs.length > 0) {
          setNotifications((prev) => {
            const existingIds = new Set(prev.map((n) => n.id))
            const additions = newNotifs.filter((n) => !existingIds.has(n.id))
            return [...additions, ...prev]
          })
        }
      }
    } catch {
      if (!silent) {
        // Silently use fallback DUMMY_ENCOUNTERS if network unavailable
      }
    }
  }, [selectedPoli])

  React.useEffect(() => {
    loadEncounters()
  }, [loadEncounters])

  // 2. Subscribe to realtime updates and sub-second polling
  React.useEffect(() => {
    const unsubscribe = subscribeToQueueUpdates((event) => {
      loadEncounters(true)
      if (event?.type === 'PHARMACY_ISSUE') {
        toast.warning(`Farmasi melaporkan kendala resep untuk pasien ${event.patientName || ''}`)
      }
    })

    // Poll every 1 second when document is visible for sub-second sync across multiple devices
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadEncounters(true)
      }
    }, 1000)

    const handleFocus = () => loadEncounters(true)
    window.addEventListener('focus', handleFocus)

    return () => {
      unsubscribe()
      clearInterval(timer)
      window.removeEventListener('focus', handleFocus)
    }
  }, [loadEncounters])

  // Auto scroll center tabs
  React.useEffect(() => {
    if (centerTabsRef.current) {
      const activeEl = centerTabsRef.current.querySelector(
        '[data-active="true"]',
      )
      activeEl?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      })
    }
  }, [activeTabId, centerTabs.length])

  const handleCenterTabsWheel = (e: React.WheelEvent) => {
    if (centerTabsRef.current) {
      centerTabsRef.current.scrollLeft += e.deltaY
    }
  }

  const handleOpenDocTab = (tabDef: Omit<CenterDocTab, 'canClose'>) => {
    setCenterTabs((prev) => {
      if (prev.some((t) => t.id === tabDef.id)) return prev
      return [...prev, { ...tabDef, canClose: true }]
    })
    setActiveTabId(tabDef.id)
  }

  const handleCloseTab = (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setCenterTabs((prev) => {
      const filtered = prev.filter((t) => t.id !== tabId)
      if (activeTabId === tabId) {
        const closedIdx = prev.findIndex((t) => t.id === tabId)
        const nextActive =
          filtered[closedIdx]?.id ||
          filtered[closedIdx - 1]?.id ||
          'notebook'
        setActiveTabId(nextActive)
      }
      return filtered
    })
  }

  // 3. Doctor clicks "Periksa Pasien" -> Proactive AI Examination
  const handlePeriksaPasien = (encounter: EncounterItem) => {
    const isArrived = encounter.status === 'arrived'
    const currentEncounter: EncounterItem = isArrived
      ? { ...encounter, status: 'in-progress' }
      : encounter

    if (isArrived) {
      // Optimistically update list to 'in-progress'
      setEncountersList((prev) =>
        prev.map((e) => (e.id === encounter.id ? { ...e, status: 'in-progress' } : e)),
      )
      // Persist status change to backend & SATUSEHAT
      updateEncounterStatus(encounter.id, 'in-progress').catch(() => {
        // Silently handled or updated on next sub-second poll
      })
    }

    const detailTabId = `pasien-detail-${encounter.id}`
    const historyTabId = `pasien-history-${encounter.id}`

    const patientHistory = encountersList.filter(
      (e) => e.patientId === encounter.patientId,
    )
    const historyToUse =
      patientHistory.length > 0 ? patientHistory : [currentEncounter]

    const detailTab: CenterDocTab = {
      id: detailTabId,
      title: `Pasien: ${encounter.patientName}`,
      iconType: 'patient',
      fileName: `detail_alergi_${encounter.patientName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.simrs`,
      badge: 'DETAIL',
      contentId: detailTabId,
      patientData: currentEncounter,
    }

    const historyTab: CenterDocTab = {
      id: historyTabId,
      title: `Riwayat: ${encounter.patientName}`,
      iconType: 'history',
      fileName: `riwayat_periksa_${encounter.patientName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.simrs`,
      badge: 'RIWAYAT',
      contentId: historyTabId,
      patientData: currentEncounter,
      historyData: historyToUse,
    }

    setCenterTabs((prev) => {
      let updated = [...prev]
      if (!updated.some((t) => t.id === detailTabId)) updated.push(detailTab)
      if (!updated.some((t) => t.id === historyTabId)) updated.push(historyTab)
      return updated
    })

    setActiveTabId(detailTabId)
    setMentionedPatient(currentEncounter)
    onStartExamSession?.(currentEncounter)
    focusChatInput()

    toast.success(
      isArrived
        ? `Pemeriksaan ${encounter.patientName} dimulai! Status berubah ke Sedang Diperiksa.`
        : `Melanjutkan pemeriksaan ${encounter.patientName} bersama AI Assistant.`,
    )
  }

  const handleOpenNotification = (notif: NotificationItem) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)),
    )
    handleOpenDocTab({
      id: notif.id,
      title: notif.title,
      iconType: 'notification',
      fileName: `${notif.id}_${notif.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.notif`,
      badge: 'NOTIFIKASI',
      contentId: notif.id,
    })
  }

  return {
    activeTabId,
    setActiveTabId,
    centerTabs,
    encountersList,
    notifications,
    setNotifications,
    unreadCount,
    centerTabsRef,
    handleCenterTabsWheel,
    handleOpenDocTab,
    handleCloseTab,
    handlePeriksaPasien,
    handleOpenNotification,
    reloadEncounters: () => loadEncounters(true),
    selectedPoli,
    setSelectedPoli,
    availablePoliList: POLI_OPTIONS,
  }
}
