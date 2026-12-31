// SPDX-License-Identifier: EPL-2.0

import {
  showPopup as showPlatformPopup,
  type AnyComponent,
  type AnySvelteComponent,
  type PopupAlignment,
  type PopupResult
} from '@hcengineering/ui'
import type { ComponentProps, ComponentType } from 'react'

/** Props that the popup host adds. A component that opens as a popup extends this. */
export interface PopupProps<Result = unknown> {
  /** Closes the popup. No argument means cancelled. */
  onClose?: (result?: Result) => void
  /** Reports an intermediate result while the popup stays open. */
  onUpdate?: (result: Result) => void
}

type OwnProps<C> = C extends ComponentType<any> ? Omit<ComponentProps<C>, 'onClose' | 'onUpdate'> : Record<string, unknown>
type ResultOf<C> = C extends ComponentType<infer P> ? (P extends PopupProps<infer Result> ? Result : unknown) : any
type PopupOptions = Parameters<typeof showPlatformPopup>[5]

const focusOrigins = new Map<string, HTMLElement>()

/** The element that had the focus when the popup was opened; it gets the focus back. */
export function takeFocusOrigin (popupId: string): HTMLElement | undefined {
  const origin = focusOrigins.get(popupId)
  focusOrigins.delete(popupId)
  return origin
}

/**
 * Opens a component as a popup from an event handler or from logic.
 *
 * @param component a React component of this feature, or the id of a component of another plugin
 * @param position an element or its position for a popover, a name such as 'top' or 'center' for a dialog
 * @param onClose receives the result, or undefined when the popup was cancelled
 * @public
 */
export function showPopup<C extends ComponentType<any> | AnyComponent> (
  component: C,
  props: OwnProps<C>,
  position?: PopupAlignment | HTMLElement,
  onClose?: (result: ResultOf<C> | undefined) => void | Promise<void>,
  onUpdate?: (result: ResultOf<C>) => void | Promise<void>,
  options?: PopupOptions
): PopupResult {
  const origin = document.activeElement
  const popup = showPlatformPopup(
    component as AnyComponent | AnySvelteComponent,
    props,
    position as PopupAlignment,
    onClose,
    onUpdate,
    options
  )
  if (origin instanceof HTMLElement && origin !== document.body) focusOrigins.set(popup.id, origin)
  return popup
}

export { closePopup } from '@hcengineering/ui'
