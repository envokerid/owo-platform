// SPDX-License-Identifier: EPL-2.0

import contact, { contactId } from '@hcengineering/contact'
import { addLocation, getMetadata, getResource } from '@hcengineering/platform'
import { ButtonGroup } from '@hcengineering/ui'
import { render } from '@testing-library/react'
import { createElement, type ComponentType } from 'react'
import { expect, it } from 'vitest'
import { SvelteComponent } from './svelte-runtime'

it('shows a placeholder with the path for a Svelte component without a React version', () => {
  const { container } = render(createElement(ButtonGroup as unknown as ComponentType))
  expect(container).toHaveTextContent('packages/ui/src/components/ButtonGroup.svelte')
})

it('finds the functions, components and icons of a plugin by id', async () => {
  addLocation(contactId, async () => await import('@hcengineering/contact-resources'))
  await import('@hcengineering/contact-assets')
  expect(typeof (await getResource(contact.function.GetColorUrl))).toBe('function')
  expect(await getResource(contact.component.CreatePerson)).toBeDefined()
  expect(getMetadata(contact.icon.Person)).toMatch(/#person$/)
}, 60000)

it('refuses to create Svelte components', () => {
  expect(() => new SvelteComponent()).toThrow('Svelte component')
})
