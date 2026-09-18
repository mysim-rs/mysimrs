import * as React from 'react'

import type { EncounterItem } from '#/services/encounter-api.service'
import { useByokChat } from './use-byok-chat'
import { useByokTabs } from './use-byok-tabs'

export function useByokState(initialPoliId?: string) {
  // Navigation & views state
  const [activeSidebarView, setActiveSidebarView] = React.useState<
    'dashboard' | 'notifications'
  >('dashboard')
  const [isDarkMode, setIsDarkMode] = React.useState(true)

  // Chat panel resizing state
  const [chatWidth, setChatWidth] = React.useState(430)
  const isResizingRef = React.useRef(false)

  // Patient mention state
  const [mentionedPatient, setMentionedPatient] =
    React.useState<EncounterItem | null>(null)

  const tabsRef = React.useRef<{ reloadEncounters: () => void } | null>(null)

  const chatHook = useByokChat(
    mentionedPatient,
    setMentionedPatient,
    () => tabsRef.current?.reloadEncounters(),
  )

  const focusChatInput = () => {
    setTimeout(() => {
      chatHook.textareaRef.current?.focus()
    }, 100)
  }

  const tabsHook = useByokTabs(
    setMentionedPatient,
    focusChatInput,
    chatHook.startExamSession,
    initialPoliId,
  )

  tabsRef.current = tabsHook

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev
      if (typeof document !== 'undefined') {
        if (next) {
          document.documentElement.classList.add('dark')
        } else {
          document.documentElement.classList.remove('dark')
        }
      }
      return next
    })
  }

  // Resize splitter mouse drag handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    isResizingRef.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingRef.current) return
      const newWidth = window.innerWidth - e.clientX
      const clamped = Math.max(280, Math.min(newWidth, 850))
      setChatWidth(clamped)
    }

    const handleMouseUp = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [])

  return {
    activeSidebarView,
    setActiveSidebarView,
    isDarkMode,
    toggleDarkMode,
    chatWidth,
    setChatWidth,
    handleMouseDown,
    mentionedPatient,
    setMentionedPatient,
    ...tabsHook,
    ...chatHook,
  }
}
