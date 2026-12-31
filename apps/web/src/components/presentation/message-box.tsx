// Copyright © 2020 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import { Analytics } from '@hcengineering/analytics'
import { unknownError, type IntlString, type Status } from '@hcengineering/platform'
import presentation from '@hcengineering/presentation'
import { useState, type ReactNode } from 'react'
import { IconInfo } from '@/components/icons/icon-info'
import { IntlLabel } from '@/components/shared/intl-label'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { notConverted } from '@/platform/not-converted'
import { PopupTitle } from '@/platform/popup-context'
import type { PopupProps } from '@/platform/popups'

export interface MessageBoxProps extends PopupProps<boolean> {
  label: IntlString
  labelProps?: Record<string, unknown>
  /** A title that is not translated, such as a name. Shown instead of `label`. */
  labelStr?: string
  message: IntlString
  /** The message contains HTML. */
  richMessage?: boolean
  /** Params of the message. */
  params?: Record<string, unknown>
  okLabel?: IntlString
  /** Marks an action that cannot be undone. The focus starts at Cancel. */
  dangerous?: boolean
  /** Shows Cancel beside Ok. */
  canSubmit?: boolean
  /** Runs before the box closes. When it fails, the box stays open and shows the error. */
  action?: () => Promise<void>
}

const HtmlViewer = notConverted('packages/presentation/src/components/HTMLViewer.svelte')

/** Asks for a confirmation or tells something. Opened with showPopup; the result is true after Ok. */
export function MessageBox ({
  label,
  labelProps,
  labelStr,
  message,
  richMessage = false,
  params,
  okLabel = presentation.string.Ok,
  dangerous = false,
  canSubmit = true,
  action,
  onClose
}: MessageBoxProps): ReactNode {
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<Status>()

  async function submit (): Promise<void> {
    setProcessing(true)
    setError(undefined)
    try {
      await action?.()
    } catch (err) {
      setError(unknownError(err))
      Analytics.handleError(err instanceof Error ? err : new Error(String(err)))
      return
    } finally {
      setProcessing(false)
    }
    onClose?.(true)
  }

  return (
    <div className='flex min-h-0 w-120 max-w-full flex-col px-7 pt-8 pb-7 select-none'>
      <PopupTitle className='mb-4 shrink-0 truncate text-base leading-5 font-medium text-caption'>
        {labelStr ?? <IntlLabel label={label} params={labelProps} />}
      </PopupTitle>
      <div className='mb-7 min-h-0 overflow-y-auto leading-4.5 wrap-break-word text-foreground'>
        {richMessage ? <HtmlViewer /> : <IntlLabel label={message} params={params} />}
      </div>
      {error !== undefined && (
        <div role='alert' className='mb-4 flex shrink-0 items-center justify-center gap-2 text-destructive'>
          <IconInfo />
          <span className='min-w-0 text-xs wrap-break-word'><IntlLabel label={error.code} params={error.params} /></span>
        </div>
      )}
      <div className='flex shrink-0 flex-row-reverse gap-2'>
        <Button
          size='lg'
          className='px-3'
          variant={dangerous ? 'destructive' : 'default'}
          autoFocus={!dangerous}
          disabled={processing}
          onClick={() => { void submit() }}
        >
          {processing && <Spinner />}
          <IntlLabel label={okLabel} />
        </Button>
        {canSubmit && (
          <Button size='lg' className='px-3' autoFocus={dangerous} onClick={() => onClose?.(false)}>
            <IntlLabel label={presentation.string.Cancel} />
          </Button>
        )}
      </div>
    </div>
  )
}
