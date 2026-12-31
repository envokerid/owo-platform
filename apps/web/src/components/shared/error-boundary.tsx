// SPDX-License-Identifier: EPL-2.0

import { Analytics } from '@hcengineering/analytics'
import { Component as ReactComponent, type ErrorInfo, type ReactNode } from 'react'

export interface ErrorBoundaryProps {
  children: ReactNode
}

interface State {
  error?: Error
}

/** Keeps an error in one part of the screen from removing the rest. */
export class ErrorBoundary extends ReactComponent<ErrorBoundaryProps, State> {
  override state: State = {}

  static getDerivedStateFromError (error: Error): State {
    return { error }
  }

  override componentDidCatch (error: Error, _info: ErrorInfo): void {
    Analytics.handleError(error)
  }

  override render (): ReactNode {
    if (this.state.error === undefined) return this.props.children
    return (
      <pre role='alert' className='max-h-36 overflow-auto rounded-md bg-destructive/10 p-2 text-xs text-destructive'>
        {this.state.error.message}
      </pre>
    )
  }
}
