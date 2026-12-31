<!-- SPDX-License-Identifier: EPL-2.0 -->

# Stories and tests

## Story

`<name>.story.tsx` beside the component. Both versions get the same case, so the comparison is fair.

```tsx
export default defineStory({
  svelte: 'packages/presentation/src/components/MessageBox.svelte',
  component: MessageBox,
  cases: {
    question: { popup: 'center', props: { label: ui.string.Cancel, message: ui.string.Ok } },
    dangerous: { popup: 'center', props: { …, dangerous: true } }
  }
})
```

| Field of a case | Use |
| --- | --- |
| `props` | same names in both versions |
| `svelteProps`, `reactProps` | where names differ |
| `svelteSlots` | slot content as HTML: `{ default: 'Text' }` |
| `render` | the React side as a component with hooks, for controlled values and children |
| `svelte` | another original: one React component can replace several, each with its own cases |
| `popup` | opens both with `showPopup`: `'anchor'` at a button, or a position name |
| `width`, `height` | a narrow area; a height for a component that fills its parent |
| `noData` | without the demo documents: the empty state of a component that loads its data |
| `click`, `hover` | the picture is taken after a click on, or with the pointer over, the element with this text: loading, error, tooltip |
| `focus` | the picture is taken after pressing Tab |

- `data: true` on the story connects both sides to the real model with `gallery/demo-data.ts`: four people, a project, five issues. Need more? Add documents there, never change existing ones.
- For slots with components write `<name>.story.svelte` and set `svelte: () => import('./<name>.story.svelte')`. It is the only kind of Svelte file you may create. Name the original in a comment of the story, in quotes: `// 'packages/ui/src/components/Header.svelte'`.
- `report('change', value)` in a React callback shows the event beside the one of Svelte.
- The path of each original has to appear in a story: `where.mjs` counts by it. A `primitive` has its story beside the file in `components/ui`.

**Cases every component needs:** the normal state, disabled or read-only if it exists, empty, a text of 100 characters in a narrow width, and an error or loading state if it exists.

```bash
cd apps/web && node scripts/gallery.mjs 5180        # http://127.0.0.1:5180/gallery.html
node .agents/skills/svelte-to-react/scripts/capture.mjs components/presentation/message-box
```

`capture.mjs` writes to `apps/web/.review/` (not in git): pictures with Svelte on the left and React on the right, and `result.json` with what a screen reader gets, the events and the errors.

## Test

`<name>.test.tsx` with Vitest and Testing Library.

```tsx
it('returns true after the action succeeded', async () => {
  const onClose = vi.fn()
  render(<MessageBox label={ui.string.Ok} message={ui.string.Cancel} action={async () => {}} onClose={onClose} />)
  await userEvent.click(screen.getByRole('button', { name: 'Ok' }))
  expect(onClose).toHaveBeenCalledWith(true)
})
```

- Find elements by role and name. That also tests the name for screen readers.
- Test what a user notices: the result, the keys, a failure. Not classes, not state.
- Texts of `ui`, `presentation` and `platform` are loaded. For another plugin: `addStringsLoader(trackerId, loadLang)` with `loadLang` from `@hcengineering/tracker-assets/lang`.
- With documents: `await connectDemo()` from `@/test/demo` in `beforeAll`.
- Do not mock `@hcengineering/ui` or `presentation`: they work in tests.
- Base UI opens and closes over several steps: `await screen.findByRole(…)`, not `getByRole` right after a click.
- `getEmbeddedLabel` ignores params. For a text with params use a string of `ui`, `view` or `notification`.
- A live query on a transaction class (`core.class.TxCUD`) matches the transactions themselves, not stored documents.
- Logic in `lib/` gets `<name>.test.ts` without React.
