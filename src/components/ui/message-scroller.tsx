'use client'

import * as React from 'react'
import { ArrowDown } from 'lucide-react'
import { cn } from '#/lib/utils'

interface MessageScrollerContextValue {
  viewportRef: React.RefObject<HTMLDivElement | null>
  isAtBottom: boolean
  isAutoScrolling: boolean
  scrollToEnd: () => void
  scrollToBottom: () => void
}

const MessageScrollerContext = React.createContext<MessageScrollerContextValue | null>(null)

export function useMessageScroller() {
  const context = React.useContext(MessageScrollerContext)
  if (!context) {
    throw new Error('useMessageScroller must be used within MessageScrollerProvider')
  }
  return context
}

export interface MessageScrollerProviderProps {
  children: React.ReactNode
  autoScroll?: boolean
  defaultScrollPosition?: 'start' | 'end' | 'last-anchor'
}

export function MessageScrollerProvider({
  children,
  autoScroll = true,
  defaultScrollPosition = 'last-anchor',
}: MessageScrollerProviderProps) {
  const viewportRef = React.useRef<HTMLDivElement | null>(null)
  const [isAtBottom, setIsAtBottom] = React.useState(true)
  const [isAutoScrolling, setIsAutoScrolling] = React.useState(false)

  const checkIsAtBottom = React.useCallback(() => {
    const el = viewportRef.current
    if (!el) return true
    const threshold = 64
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= threshold
    return atBottom
  }, [])

  const scrollToEnd = React.useCallback(() => {
    const el = viewportRef.current
    if (!el) return
    setIsAutoScrolling(true)
    el.scrollTo({
      top: el.scrollHeight,
      behavior: 'smooth',
    })
    setTimeout(() => {
      setIsAutoScrolling(false)
      setIsAtBottom(true)
    }, 300)
  }, [])

  const scrollToBottom = scrollToEnd

  // Initial scroll position
  React.useEffect(() => {
    const el = viewportRef.current
    if (!el) return

    if (defaultScrollPosition === 'end' || defaultScrollPosition === 'last-anchor') {
      el.scrollTop = el.scrollHeight
      setIsAtBottom(true)
    } else if (defaultScrollPosition === 'start') {
      el.scrollTop = 0
      setIsAtBottom(false)
    }
  }, [defaultScrollPosition])

  return (
    <MessageScrollerContext.Provider
      value={{
        viewportRef,
        isAtBottom,
        isAutoScrolling,
        scrollToEnd,
        scrollToBottom,
      }}
    >
      {children}
    </MessageScrollerContext.Provider>
  )
}

export interface MessageScrollerProps extends React.HTMLAttributes<HTMLDivElement> {}

export const MessageScroller = React.forwardRef<HTMLDivElement, MessageScrollerProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        data-slot="message-scroller"
        className={cn('relative flex size-full min-h-0 flex-col overflow-hidden', className)}
        {...props}
      >
        {children}
      </div>
    )
  },
)
MessageScroller.displayName = 'MessageScroller'

export interface MessageScrollerViewportProps extends React.HTMLAttributes<HTMLDivElement> {}

export const MessageScrollerViewport = React.forwardRef<HTMLDivElement, MessageScrollerViewportProps>(
  ({ className, children, onScroll, ...props }, ref) => {
    const { viewportRef, isAtBottom, isAutoScrolling } = useMessageScroller()

    // Assign forwarded ref & context ref
    const handleRef = (node: HTMLDivElement | null) => {
      viewportRef.current = node
      if (typeof ref === 'function') {
        ref(node)
      } else if (ref) {
        ;(ref as React.MutableRefObject<HTMLDivElement | null>).current = node
      }
    }

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
      onScroll?.(e)
      const el = e.currentTarget
      const threshold = 64
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= threshold
      // Direct DOM update / fast sync
      const button = el.parentElement?.querySelector('[data-slot="message-scroller-button"]') as HTMLElement | null
      if (button) {
        if (atBottom) {
          button.setAttribute('data-active', 'false')
          button.style.pointerEvents = 'none'
          button.style.opacity = '0'
          button.style.transform = 'translate(-50%, 12px) scale(0.95)'
        } else {
          button.setAttribute('data-active', 'true')
          button.style.pointerEvents = 'auto'
          button.style.opacity = '1'
          button.style.transform = 'translate(-50%, 0) scale(1)'
        }
      }
    }

    return (
      <div
        ref={handleRef}
        role="region"
        aria-label="Messages"
        tabIndex={0}
        data-slot="message-scroller-viewport"
        data-autoscrolling={isAutoScrolling ? 'true' : undefined}
        onScroll={handleScroll}
        className={cn(
          'size-full min-h-0 min-w-0 overflow-y-auto overscroll-contain outline-none scrollbar-thin scrollbar-thumb-neutral-800 scrollbar-track-transparent',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    )
  },
)
MessageScrollerViewport.displayName = 'MessageScrollerViewport'

export interface MessageScrollerContentProps extends React.HTMLAttributes<HTMLDivElement> {}

export const MessageScrollerContent = React.forwardRef<HTMLDivElement, MessageScrollerContentProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        role="log"
        aria-relevant="additions"
        data-slot="message-scroller-content"
        className={cn('flex h-max min-h-full flex-col gap-4 p-3.5', className)}
        {...props}
      >
        {children}
      </div>
    )
  },
)
MessageScrollerContent.displayName = 'MessageScrollerContent'

export interface MessageScrollerItemProps extends React.HTMLAttributes<HTMLDivElement> {
  messageId?: string
  scrollAnchor?: boolean
}

export const MessageScrollerItem = React.forwardRef<HTMLDivElement, MessageScrollerItemProps>(
  ({ className, messageId, scrollAnchor, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        data-slot="message-scroller-item"
        data-message-id={messageId}
        data-scroll-anchor={scrollAnchor ? 'true' : 'false'}
        className={cn('min-w-0 shrink-0 [content-visibility:auto] [contain-intrinsic-size:auto_6rem]', className)}
        {...props}
      >
        {children}
      </div>
    )
  },
)
MessageScrollerItem.displayName = 'MessageScrollerItem'

export interface MessageScrollerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  direction?: 'start' | 'end'
}

export const MessageScrollerButton = React.forwardRef<HTMLButtonElement, MessageScrollerButtonProps>(
  ({ className, direction = 'end', onClick, ...props }, ref) => {
    const { scrollToEnd } = useMessageScroller()

    return (
      <button
        ref={ref}
        type="button"
        data-slot="message-scroller-button"
        data-active="false"
        data-direction={direction}
        title="Scroll to latest messages"
        onClick={(e) => {
          onClick?.(e)
          scrollToEnd()
        }}
        className={cn(
          'absolute bottom-3 left-1/2 -translate-x-1/2 z-20 size-7 rounded-full bg-neutral-800/95 hover:bg-neutral-700 border border-neutral-700/80 text-neutral-300 shadow-lg transition-all duration-200 flex items-center justify-center opacity-0 pointer-events-none translate-y-3 scale-95',
          className,
        )}
        {...props}
      >
        <ArrowDown className="size-3.5" />
        <span className="sr-only">Scroll to bottom</span>
      </button>
    )
  },
)
MessageScrollerButton.displayName = 'MessageScrollerButton'
