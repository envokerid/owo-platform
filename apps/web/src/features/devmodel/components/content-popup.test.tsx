// SPDX-License-Identifier: EPL-2.0

import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ContentPopup } from './content-popup'

it('shows the value as JSON with two spaces', () => {
  const content = { objectId: 'demo:class:Invoice', attributes: { count: 3 } }
  const { container } = render(<ContentPopup content={content} />)
  expect(container.textContent).toBe(JSON.stringify(content, undefined, 2))
})
