'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '#/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from './avatar'

const messageVariants = cva(
  'flex w-full items-start gap-2.5 sm:gap-3 transition-opacity',
  {
    variants: {
      from: {
        user: 'justify-end',
        assistant: 'justify-start',
        system: 'justify-center',
      },
    },
    defaultVariants: {
      from: 'assistant',
    },
  },
)

export interface MessageProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof messageVariants> {}

const Message = React.forwardRef<HTMLDivElement, MessageProps>(
  ({ className, from = 'assistant', children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        data-slot="message"
        data-from={from}
        className={cn(messageVariants({ from }), className)}
        {...props}
      >
        {children}
      </div>
    )
  },
)
Message.displayName = 'Message'

export interface MessageAvatarProps
  extends React.ComponentPropsWithoutRef<typeof Avatar> {
  fallback?: React.ReactNode
  src?: string
  alt?: string
}

const MessageAvatar = React.forwardRef<
  React.ElementRef<typeof Avatar>,
  MessageAvatarProps
>(({ className, fallback, src, alt, children, ...props }, ref) => {
  return (
    <Avatar
      ref={ref}
      data-slot="message-avatar"
      className={cn(
        'size-8 sm:size-9 shrink-0 mt-0.5 shadow-2xs border border-border/80 rounded-xl',
        className,
      )}
      {...props}
    >
      {src && <AvatarImage src={src} alt={alt || 'Avatar'} />}
      <AvatarFallback className="text-xs font-bold bg-muted text-muted-foreground rounded-xl">
        {fallback || children}
      </AvatarFallback>
    </Avatar>
  )
})
MessageAvatar.displayName = 'MessageAvatar'

export interface MessageContainerProps
  extends React.HTMLAttributes<HTMLDivElement> {
  from?: 'user' | 'assistant' | 'system'
}

const MessageContainer = React.forwardRef<
  HTMLDivElement,
  MessageContainerProps
>(({ className, from = 'assistant', children, ...props }, ref) => {
  return (
    <div
      ref={ref}
      data-slot="message-container"
      className={cn(
        'flex flex-col gap-2 max-w-[90%] sm:max-w-[80%] md:max-w-[72%]',
        from === 'user'
          ? 'items-end'
          : from === 'assistant'
            ? 'items-start'
            : 'items-center',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
})
MessageContainer.displayName = 'MessageContainer'

const messageContentVariants = cva(
  'p-3.5 sm:p-4 text-sm leading-relaxed break-words font-sans shadow-xs transition-colors',
  {
    variants: {
      from: {
        user: 'rounded-2xl rounded-tr-xs bg-primary text-primary-foreground font-normal shadow-xs',
        assistant:
          'rounded-2xl rounded-tl-xs bg-card text-card-foreground border border-border/80 shadow-xs max-w-full overflow-x-auto',
        system:
          'rounded-xl bg-muted/60 text-muted-foreground text-xs text-center border border-border/50',
      },
    },
    defaultVariants: {
      from: 'assistant',
    },
  },
)

export interface MessageContentProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof messageContentVariants> {}

const MessageContent = React.forwardRef<
  HTMLDivElement,
  MessageContentProps
>(({ className, from = 'assistant', children, ...props }, ref) => {
  return (
    <div
      ref={ref}
      data-slot="message-content"
      className={cn(messageContentVariants({ from }), className)}
      {...props}
    >
      {children}
    </div>
  )
})
MessageContent.displayName = 'MessageContent'

const MessageActions = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => {
  return (
    <div
      ref={ref}
      data-slot="message-actions"
      className={cn(
        'flex items-center gap-1 pt-1 opacity-80 hover:opacity-100 transition-opacity',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
})
MessageActions.displayName = 'MessageActions'

export {
  Message,
  MessageAvatar,
  MessageContainer,
  MessageContent,
  MessageActions,
  messageVariants,
  messageContentVariants,
}
