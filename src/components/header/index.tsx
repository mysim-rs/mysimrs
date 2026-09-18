import type { ComponentProps, ReactNode } from 'react'
import { ArrowLeft, LogOut } from 'lucide-react'

import { Button } from '#/components/ui/button'
import { logger } from '#/lib/logger'
import { cn } from '#/lib/utils'

export interface HeaderProps extends Omit<ComponentProps<'header'>, 'title'> {
  title: ReactNode
  onLogout: () => void | Promise<void>
  onBack?: () => void
}

export function Header({
  title,
  onBack,
  onLogout,
  className,
  ...props
}: HeaderProps) {
  const handleBack = () => {
    logger.info('header.back_clicked')
    onBack?.()
  }

  const handleLogout = async () => {
    logger.info('header.logout_started')

    try {
      await onLogout()
      logger.success('header.logout_succeeded')
    } catch (error) {
      logger.error('header.logout_failed', { error: String(error) })
    }
  }

  return (
    <header
      className={cn(
        'relative flex h-16 items-center justify-between border-b bg-background px-4',
        className,
      )}
      {...props}
    >
      <div className="flex w-24 items-center justify-start">
        {onBack ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Kembali"
            onClick={handleBack}
          >
            <ArrowLeft />
          </Button>
        ) : null}
      </div>

      <div className="absolute left-1/2 max-w-[calc(100%_-_12rem)] -translate-x-1/2 truncate text-center text-lg font-semibold">
        {title}
      </div>

      <div className="flex w-24 items-center justify-end">
        <Button type="button" variant="outline" onClick={handleLogout}>
          <LogOut />
          Logout
        </Button>
      </div>
    </header>
  )
}
