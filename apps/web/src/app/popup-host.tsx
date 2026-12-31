// Copyright © 2020, 2021 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { popupstore, type CompAndProps, type PopupPosAlignment, type PopupPositionElement } from '@hcengineering/ui'
import { cn } from '@/lib/cn'
import { Suspense, useEffect, useId, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { ErrorBoundary } from '@/components/shared/error-boundary'
import { useStore } from '@/hooks/use-store'
import { PopupContext, type PopupControls } from '@/platform/popup-context'
import { takeFocusOrigin } from '@/platform/popups'

const surface =
  'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg bg-popover text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none'

const center = 'top-1/2 left-1/2 max-h-[calc(100vh-2rem)] max-w-[calc(100vw-2rem)] -translate-1/2'
const below = 'top-[calc(var(--status-bar-height)+4px)]'

const placements: Record<PopupPosAlignment, string> = {
  top: 'top-[15vh] left-1/2 max-h-[75vh] max-w-[calc(100vw-2rem)] -translate-x-1/2',
  center,
  centered: 'inset-x-[25%] inset-y-[15%]',
  middle: 'top-[15%] bottom-3 left-1/2 -translate-x-1/2',
  right: `${below} right-3 bottom-3 max-w-1/2`,
  float: `${below} right-1 bottom-1 left-[60%]`,
  full: 'inset-0 rounded-none',
  'full-centered': 'inset-x-2 top-5 bottom-2',
  content: `${below} inset-x-1 bottom-1`,
  'help-center': `${below} right-3 bottom-3`,
  status: `${below} right-3`,
  movable: `${below} right-4`,
  logo: 'top-11 left-20 max-h-[calc(100vh-5.5rem)] max-w-2xl',
  'logo-mini': 'top-10 left-2 max-h-[calc(100vh-5.5rem)] max-w-2xl',
  'logo-portrait': 'bottom-16 left-2 max-w-[calc(100vw-1rem)]',
  account: 'bottom-11 left-20 max-h-[calc(100vh-5.5rem)] max-w-2xl',
  'account-portrait': 'right-2 bottom-16 max-w-[calc(100vw-1rem)]',
  'account-mobile': 'bottom-2 left-16 max-w-[calc(100vw-5rem)]',
  notify: 'top-10 left-19 max-h-[calc(100vh-5rem)] max-w-2xl',
  'notify-mobile': 'bottom-16 left-2 max-w-[calc(100vw-1rem)]'
}

/** Shows everything that was opened with showPopup. Mounted once, at the root of the app. */
export function PopupHost (): ReactNode {
  const popups = useStore(popupstore).filter((popup) => popup.dock !== true)
  return <PopupLayer popups={popups} />
}

/** One popup with the ones opened after it inside, so that Escape and focus go to the last one. */
function PopupLayer ({ popups }: { popups: CompAndProps[] }): ReactNode {
  const [popup, ...rest] = popups
  if (popup === undefined) return null
  return <PopupView key={popup.id} popup={popup} above={rest} />
}

function PopupView ({ popup, above }: { popup: CompAndProps, above: CompAndProps[] }): ReactNode {
  const [updates, setUpdates] = useState<Record<string, unknown>>({})
  const [origin] = useState(() => takeFocusOrigin(popup.id))
  const titleId = useId()
  const guard = useRef<(() => boolean) | undefined>(undefined)

  const controls = useMemo<PopupControls>(
    () => ({
      titleId,
      close (result) {
        popup.onClose?.(result)
        popup.close()
      },
      setGuard (next) {
        guard.current = next
      }
    }),
    [popup, titleId]
  )

  useEffect(() => {
    popup.update = (props) => {
      setUpdates((previous) => ({ ...previous, ...props }))
    }
  }, [popup])

  const onOpenChange = (open: boolean): void => {
    if (!open && guard.current?.() !== false) controls.close()
  }
  const finalFocus = (): HTMLElement | boolean => (origin?.isConnected === true ? origin : true)

  const Content = popup.is as unknown as ComponentType<Record<string, unknown>>
  const content = (
    <PopupContext value={controls}>
      <ErrorBoundary>
        <Suspense>
          <Content {...popup.props} {...updates} onClose={controls.close} onUpdate={popup.onUpdate} />
        </Suspense>
      </ErrorBoundary>
      <PopupLayer popups={above} />
    </PopupContext>
  )

  const element = popup.element
  if (element != null && typeof element === 'object') {
    return (
      <Popover.Root open modal={popup.options.overlay} onOpenChange={onOpenChange}>
        <Popover.Portal>
          <Popover.Positioner anchor={element} {...popoverSide(element)} sideOffset={4} className='isolate z-50'>
            <Popover.Popup
              id={popup.options.refId}
              aria-labelledby={titleId}
              finalFocus={finalFocus}
              className={cn(surface, 'max-h-(--available-height) max-w-(--available-width)')}
            >
              {content}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    )
  }
  return (
    <Dialog.Root open modal={popup.options.overlay} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {popup.options.overlay && <Dialog.Backdrop forceRender className='fixed inset-0 isolate z-50 bg-overlay' />}
        <Dialog.Popup
          id={popup.options.refId}
          aria-labelledby={titleId}
          finalFocus={finalFocus}
          className={cn(surface, 'fixed z-50', element == null ? center : placements[element])}
        >
          {content}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type PopoverSide = Pick<Popover.Positioner.Props, 'side' | 'align'>

function popoverSide ({ kind, position }: PopupPositionElement): PopoverSide {
  if (kind === 'submenu') return { side: 'inline-end', align: 'start' }
  if (position === undefined) return { side: 'bottom', align: 'start' }
  return { side: position.h === 'right' ? 'right' : 'left', align: position.v === 'top' ? 'start' : 'end' }
}
