import * as React from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { toast } from 'sonner'

import { normalizePoliIdentifier } from '#/config/poliklinik'
import { logger } from '#/lib/logger'
import { subscribeToQueueUpdates } from '#/lib/realtime-events'
import {
  fetchDoctorQueue,
  updateEncounterStatus,
} from '#/services/encounter-api.service'
import type { EncounterItem } from '#/services/encounter-api.service'
import { setDoctorQueueState } from '#/store/app-slice'
import type { AppDispatch, RootState } from '#/store/store'
import { DEFAULT_CENTER_TABS, INITIAL_NOTIFICATIONS } from '../data/dummy-data'
import type { CenterDocTab, NotificationItem } from '../types'
import { createQueueNotifications } from '../queue-notifications'

export function useByokTabs(
  setMentionedPatient: (patient: EncounterItem | null) => void,
  focusChatInput: () => void,
  onStartExamSession?: (encounter: EncounterItem) => void,
  initialPoliId?: string,
) {
  const dispatch = useDispatch<AppDispatch>()
  const { selectedPoli, queueDate, selectedScheduleId, availableSessions } =
    useSelector((state: RootState) => state.app.doctorQueue)
  const setSelectedPoli = React.useCallback(
    (value: string) =>
      dispatch(
        setDoctorQueueState({ selectedPoli: value, selectedScheduleId: '' }),
      ),
    [dispatch],
  )
  const setQueueDate = React.useCallback(
    (value: string) =>
      dispatch(
        setDoctorQueueState({ queueDate: value, selectedScheduleId: '' }),
      ),
    [dispatch],
  )
  const setSelectedScheduleId = (value: string) =>
    dispatch(setDoctorQueueState({ selectedScheduleId: value }))

  React.useEffect(() => {
    setSelectedPoli(
      initialPoliId ? normalizePoliIdentifier(initialPoliId) : 'ALL',
    )
  }, [initialPoliId, setSelectedPoli])

  const [activeTabId, setActiveTabId] = React.useState('notebook')
  const [centerTabs, setCenterTabs] =
    React.useState<CenterDocTab[]>(DEFAULT_CENTER_TABS)
  const [encountersList, setEncountersList] = React.useState<EncounterItem[]>(
    [],
  )
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS,
  )
  const unreadCount = notifications.filter((n) => !n.read).length
  const centerTabsRef = React.useRef<HTMLDivElement>(null)
  const availablePoliList = React.useMemo(() => {
    const poliByIdentifier = new Map(
      availableSessions.map((session) => [
        session.locationIdentifier,
        { value: session.locationIdentifier, label: session.locationName },
      ]),
    )
    return [
      { value: 'ALL', label: 'Semua poli tugas' },
      ...poliByIdentifier.values(),
    ]
  }, [availableSessions])

  const loadEncounters = React.useCallback(
    async (silent = false) => {
      try {
        const result = await fetchDoctorQueue({
          date: queueDate,
          locationIdentifier: selectedPoli,
          scheduleId: selectedScheduleId || undefined,
        })
        dispatch(setDoctorQueueState({ availableSessions: result.sessions }))
        setEncountersList(result.data)

        const newNotifs = createQueueNotifications(result.data)
        if (newNotifs.length > 0) {
          setNotifications((prev) => {
            const existingIds = new Set(prev.map((n) => n.id))
            const additions = newNotifs.filter((n) => !existingIds.has(n.id))
            return [...additions, ...prev]
          })
        }
      } catch (error) {
        setEncountersList([])
        dispatch(setDoctorQueueState({ availableSessions: [] }))
        if (!silent) {
          logger.error('doctor_queue.client_fetch_failed', {
            date: queueDate,
            locationIdentifier: selectedPoli,
            scheduleId: selectedScheduleId || null,
            error: error instanceof Error ? error.message : String(error),
          })
          toast.error('Gagal memuat antrian sesi praktik')
        }
      }
    },
    [dispatch, queueDate, selectedPoli, selectedScheduleId],
  )

  React.useEffect(() => {
    setEncountersList([])
  }, [queueDate, selectedPoli, selectedScheduleId])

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
    const isReadyToCall =
      encounter.status === 'arrived' || encounter.status === 'triaged'
    const currentEncounter: EncounterItem = isReadyToCall
      ? { ...encounter, status: 'in-progress' }
      : encounter

    if (isReadyToCall) {
      setEncountersList((prev) =>
        prev.map((item) =>
          item.id === encounter.id ? { ...item, status: 'in-progress' } : item,
        ),
      )
      updateEncounterStatus(encounter.id, 'in-progress').catch((error) => {
        logger.error('doctor_queue.patient_call_failed', {
          encounterId: encounter.id,
          error: error instanceof Error ? error.message : String(error),
        })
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
      isReadyToCall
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
    selectedPoli,
    setSelectedPoli,
    queueDate,
    setQueueDate,
    selectedScheduleId,
    setSelectedScheduleId,
    availableSessions,
    availablePoliList,
    reloadEncounters: () => loadEncounters(true),
  }
}
