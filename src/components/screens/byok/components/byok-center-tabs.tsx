import * as React from 'react'
import {
  Bell,
  Code2,
  FileCode,
  FileText,
  HeartPulse,
  Stethoscope,
  User,
  X,
} from 'lucide-react'

import type { CenterDocTab } from '../types'

interface ByokCenterTabsProps {
  tabs: CenterDocTab[]
  activeTabId: string
  onSelectTab: (tabId: string) => void
  onCloseTab: (tabId: string, e: React.MouseEvent) => void
  onWheel: (e: React.WheelEvent<HTMLDivElement>) => void
  centerTabsRef: React.RefObject<HTMLDivElement | null>
}

export function ByokCenterTabs({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onWheel,
  centerTabsRef,
}: ByokCenterTabsProps) {
  const currentTab = tabs.find((t) => t.id === activeTabId) || tabs[0]

  return (
    <>
      {/* Center Tab Bar with Horizontal Scroll */}
      <div
        ref={centerTabsRef}
        onWheel={onWheel}
        className="h-10 shrink-0 border-b border-border/80 bg-muted/40 flex items-center overflow-x-auto text-xs scrollbar-none flex-nowrap scroll-smooth"
      >
        {tabs.map((tab) => {
          const isActive = activeTabId === tab.id
          return (
            <div
              key={tab.id}
              data-active={isActive ? 'true' : 'false'}
              onClick={() => onSelectTab(tab.id)}
              className={`group flex items-center gap-2 px-3.5 h-full border-r border-border/70 whitespace-nowrap text-xs cursor-pointer transition-all select-none shrink-0 ${
                isActive
                  ? 'bg-background text-foreground border-t-2 border-primary font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
              }`}
            >
              {tab.iconType === 'notebook' && (
                <Stethoscope className="size-3.5 text-primary shrink-0" />
              )}
              {tab.iconType === 'patient' && (
                <User className="size-3.5 text-primary shrink-0" />
              )}
              {tab.iconType === 'history' && (
                <HeartPulse className="size-3.5 text-teal-400 shrink-0" />
              )}
              {tab.iconType === 'compute' && (
                <Code2 className="size-3.5 text-primary shrink-0" />
              )}
              {tab.iconType === 'markdown' && (
                <FileText
                  className={`size-3.5 shrink-0 ${
                    isActive ? 'text-primary' : 'text-primary/70'
                  }`}
                />
              )}
              {tab.iconType === 'code' && (
                <FileCode className="size-3.5 text-secondary-foreground shrink-0" />
              )}
              {tab.iconType === 'notification' && (
                <Bell className="size-3.5 text-primary shrink-0" />
              )}

              <span className="truncate max-w-44">{tab.title}</span>

              {!tab.unclosable && tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => onCloseTab(tab.id, e)}
                  className={`p-1 rounded-md hover:bg-muted-foreground/15 hover:text-foreground transition ${
                    isActive
                      ? 'text-muted-foreground'
                      : 'opacity-0 group-hover:opacity-100 text-muted-foreground'
                  }`}
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          )
        })}
      </div>

      {/* Document subheader: file name and icon */}
      <div className="h-9 shrink-0 border-b border-border/60 px-4 flex items-center text-xs bg-muted/20">
        <div className="flex items-center gap-2 truncate text-foreground">
          {currentTab.iconType === 'notebook' ? (
            <Stethoscope className="size-3.5 text-primary shrink-0" />
          ) : currentTab.iconType === 'patient' ? (
            <User className="size-3.5 text-primary shrink-0" />
          ) : currentTab.iconType === 'history' ? (
            <HeartPulse className="size-3.5 text-teal-400 shrink-0" />
          ) : currentTab.iconType === 'compute' ? (
            <Code2 className="size-3.5 text-primary shrink-0" />
          ) : currentTab.iconType === 'code' ? (
            <FileCode className="size-3.5 text-secondary-foreground shrink-0" />
          ) : currentTab.iconType === 'notification' ? (
            <Bell className="size-3.5 text-primary shrink-0" />
          ) : (
            <FileText className="size-3.5 text-primary shrink-0" />
          )}
          <span className="font-mono text-foreground/90 text-[11px] truncate select-text font-medium">
            {currentTab.fileName}
          </span>
        </div>
      </div>
    </>
  )
}
