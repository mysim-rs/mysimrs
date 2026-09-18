import * as React from 'react'

import type { NotificationItem } from '../types'

interface ByokNotificationDetailTabProps {
  notification: NotificationItem
}

export function ByokNotificationDetailTab({
  notification,
}: ByokNotificationDetailTabProps) {
  return (
    <article className="max-w-3xl mx-auto space-y-5 text-sm leading-relaxed pb-12">
      <h1 className="text-2xl font-bold text-foreground tracking-tight">
        {notification.title}
      </h1>

      <div className="space-y-4 text-muted-foreground text-[13px]">
        <p className="text-foreground/90 leading-relaxed">
          {notification.description}
        </p>

        <h2 className="text-lg font-bold text-foreground pt-2">
          1. Ringkasan & Informasi
        </h2>
        <p className="text-muted-foreground leading-relaxed">
          {notification.summary}
        </p>

        {notification.metrics && notification.metrics.length > 0 && (
          <>
            <h2 className="text-lg font-bold text-foreground pt-2">
              2. Status & Metrik
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
              {notification.metrics.map((m, idx) => (
                <li key={idx}>
                  <strong className="text-foreground font-semibold">
                    {m.label}:
                  </strong>{' '}
                  <span className="font-mono text-primary font-medium">
                    {m.value}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}

        {notification.logs && notification.logs.length > 0 && (
          <>
            <h2 className="text-lg font-bold text-foreground pt-2">
              3. Log Eksekusi
            </h2>
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/80 font-mono text-[12px] text-primary space-y-1 overflow-x-auto">
              {notification.logs.map((log, lIdx) => (
                <div key={lIdx} className="whitespace-pre">
                  {log}
                </div>
              ))}
            </div>
          </>
        )}

        {notification.recommendedAction && (
          <>
            <h2 className="text-lg font-bold text-foreground pt-2">
              4. Rekomendasi Tindakan
            </h2>
            <p className="text-muted-foreground">
              {notification.recommendedAction}
            </p>
          </>
        )}
      </div>
    </article>
  )
}
