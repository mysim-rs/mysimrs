const CHANNEL_NAME = 'mysimrs-queue-channel'

export type QueueEvent = {
  type:
    | 'QUEUE_UPDATED'
    | 'QUEUE_CREATED'
    | 'PHARMACY_ISSUE'
    | 'PRESCRIPTION_REVISED'
    | 'PHARMACY_PREPARED'
    | 'PHARMACY_COMPLETED'
    | 'REFERRAL_CREATED'
    | 'REFERRAL_ACCEPTED'
    | 'REFERRAL_REJECTED'
  encounterId?: string
  patientName?: string
  message?: string
  timestamp: number
}

let channel: BroadcastChannel | null = null

function getChannel() {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window && !channel) {
    channel = new BroadcastChannel(CHANNEL_NAME)
  }
  return channel
}

export function broadcastQueueUpdate(payload?: Partial<QueueEvent>) {
  if (typeof window === 'undefined') return

  const event: QueueEvent = {
    type: payload?.type || 'QUEUE_UPDATED',
    encounterId: payload?.encounterId,
    patientName: payload?.patientName,
    message: payload?.message,
    timestamp: Date.now(),
  }

  // 1. BroadcastChannel for cross-tab communication
  const bc = getChannel()
  bc?.postMessage(event)

  // 2. CustomEvent for same-window components
  window.dispatchEvent(new CustomEvent('mysimrs:queue_updated', { detail: event }))

  // 3. LocalStorage event as fallback
  try {
    localStorage.setItem('mysimrs_last_queue_update', JSON.stringify(event))
  } catch {
    // ignore
  }
}

export function subscribeToQueueUpdates(
  callback: (event?: QueueEvent) => void,
): () => void {
  if (typeof window === 'undefined') return () => {}

  const handleMessage = (e: MessageEvent<QueueEvent>) => {
    callback(e.data)
  }

  const handleCustomEvent = (e: Event) => {
    const custom = e as CustomEvent<QueueEvent>
    callback(custom.detail)
  }

  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === 'mysimrs_last_queue_update' && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as QueueEvent
        callback(parsed)
      } catch {
        callback()
      }
    }
  }

  const bc = getChannel()
  bc?.addEventListener('message', handleMessage)
  window.addEventListener('mysimrs:queue_updated', handleCustomEvent)
  window.addEventListener('storage', handleStorageEvent)

  return () => {
    bc?.removeEventListener('message', handleMessage)
    window.removeEventListener('mysimrs:queue_updated', handleCustomEvent)
    window.removeEventListener('storage', handleStorageEvent)
  }
}
