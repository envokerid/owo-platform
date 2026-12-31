// SPDX-License-Identifier: EPL-2.0

import { createContext, use, useEffect, type ReactNode } from 'react'

export interface PopupControls {
  /** The id of the element that names the popup, see PopupTitle. */
  titleId: string
  /** Closes this popup and hands `result` to the caller of showPopup. */
  close: (result?: unknown) => void
  /** Asked before Escape and a click outside close the popup. */
  setGuard: (guard: (() => boolean) | undefined) => void
}

export const PopupContext = createContext<PopupControls | undefined>(undefined)

/** The popup this component is shown in, or undefined when it is shown in a page. */
export function usePopup (): PopupControls | undefined {
  return use(PopupContext)
}

/** Keeps typed input: the popup stays open on Escape and a click outside while `canClose` returns false. */
export function usePopupGuard (canClose: () => boolean): void {
  const popup = usePopup()
  useEffect(() => {
    popup?.setGuard(canClose)
    return () => {
      popup?.setGuard(undefined)
    }
  }, [popup, canClose])
}

export interface PopupTitleProps {
  children: ReactNode
  /** `sr-only` when the popup shows no title. */
  className?: string
}

/** The title of a popup, and its name for screen readers. Every component for showPopup has one. */
export function PopupTitle ({ children, className }: PopupTitleProps): ReactNode {
  return (
    <h2 id={usePopup()?.titleId} className={className}>
      {children}
    </h2>
  )
}
