<!-- SPDX-License-Identifier: EPL-2.0 -->

# UI guide

For Svelte components, dialogs, styles and stores. The app uses **Svelte 4**: `export let`, `$:`, stores, slots and `createEventDispatcher`. Do not use Svelte 5 runes.

## Data in a component

### Live data: `createQuery`

```svelte
<script lang="ts">
  import { createQuery } from '@hcengineering/presentation'
  import tracker, { type Issue, type Project } from '@hcengineering/tracker'
  import { type Ref, SortingOrder } from '@hcengineering/core'

  export let space: Ref<Project>

  let issues: Issue[] = []

  const query = createQuery()
  $: query.query(
    tracker.class.Issue,
    { space },
    (res) => {
      issues = res
    },
    { sort: { modifiedOn: SortingOrder.Descending }, limit: 200 }
  )
</script>
```

How it behaves (`packages/presentation/src/utils.ts`):

- `createQuery()` calls `onDestroy`, so it must run while the component is being created. In a store, a plain `.ts` module or a callback, use `createQuery(true)` and call `unsubscribe()` yourself, or let it live as long as the app. Example: `packages/presentation/src/gifSettings.ts`.
- Use one `createQuery()` per result. Calling `query()` again on the same object replaces the earlier query.
- Calls with equal arguments are ignored. The callback is compared by its source text, so a callback that only closes over a changed variable is not replaced. Put the variable into the query, or react to it in a separate `$:` statement.
- The callback also runs for the first result. There is no error callback: when the server refuses, a status is shown and the result is empty.
- When a condition is not met, call `query.unsubscribe()` and clear the data. Otherwise the old result stays on screen:

```ts
$: if (space !== undefined) {
  query.query(tracker.class.Issue, { space }, (res) => { issues = res })
} else {
  query.unsubscribe()
  issues = []
}
```

### Single reads and writes

`getClient()` returns `TxOperations & Client`. `findAll`, `findOne`, `getHierarchy()` and `getModel()` are there too. Model documents (classes, viewlets, permissions) are in memory: `client.getModel().findAllSync(...)`.

An answer can arrive after the input has changed. Compare before using it:

```ts
async function load (id: Ref<Doc>): Promise<void> {
  const doc = await client.findOne(_class, { _id: id })
  if (id !== objectId) return // another object was opened meanwhile
  object = doc
}
```

Commit 3568f7cfb fixed messages that were sent to the previous chat because of exactly this.

### Writes that can fail

```ts
// Wrong: getClient() never rejects, so this dialog closes as if the document was saved
const client = getClient()
try { await client.createDoc(...) } catch { showError() }

// Right
const client = getClientWithTxErrors()
```

`Card` handles a rejected `okAction`: it keeps the dialog open with the input and shows the error. That works only with `getClientWithTxErrors()`. Examples: `CreateCandidate.svelte`, `IssueTimer.svelte`.

## Shared components

Look here before writing a new one. `packages/ui` knows nothing about documents; `presentation` knows the client; `view-resources` knows classes and presenters.

| Need | Use | From |
| --- | --- | --- |
| Translated text | `Label label={x.string.Y} params={{ count }}` | `ui` |
| Button | `Button` (label, icon, `kind`), `ButtonIcon`, `ModernButton`, `ButtonMenu`, `SplitButton` | `ui` |
| Text input | `EditBox`, `ModernEditbox`, `SearchInput`, `NumberInput` | `ui` |
| Choice | `DropdownLabels` (plain text), `DropdownLabelsIntl` (translated), `Toggle`, `CheckBox`, `RadioButton`, `TabList` | `ui` |
| Scrolling | `Scroller`. Not `overflow: auto` | `ui` |
| Waiting and empty | `Loading`, `Spinner`; a `Label` for the empty state | `ui` |
| Page frame | `Header`, `Breadcrumb`, `Separator`, `NavItem`, `NavGroup` | `ui` |
| Icon | `Icon icon={x.icon.Y} size={'small'}`, `IconAdd`, `IconClose`, `IconMoreH` and others | `ui` |
| Component by id | `Component is={x.component.Y} props={{ ... }}` | `ui` |
| Create or edit dialog | `Card` | `presentation` |
| Confirmation | `MessageBox` | `presentation` |
| Choose a space or document | `SpaceSelector`, `ObjectPopup`, `ObjectSearchPopup` | `presentation` |
| Edit any attribute | `AttributeEditor`, `AttributeBarEditor`, `AttributesBar` | `presentation` |
| Extension points for other plugins | `ComponentExtensions` | `presentation` |
| Rich text, read only | `MessageViewer`, `LiteMessageViewer` | `presentation` |
| File and image | `FilePreview`, `Image` | `presentation` |
| Show any document | `ObjectPresenter`, `ObjectMention`, `DocNavLink` | `view-resources` |
| Table, list | `Table`, `TableBrowser`, `ViewletContentView`, or a viewlet (recipes) | `view-resources` |
| Context menu of a document | `showMenu(ev, { object })` | `view-resources` |
| Person | `Avatar`, `EmployeeBox`, `PersonPresenter`, `UserBox` | `contact-resources` |
| Editor | `StyledTextBox`, `CollaborativeAttributeBox`, `AttachmentStyledBox` | `text-editor-resources`, `attachment-resources` |

## Popups, panels, navigation

```ts
showPopup(CreateIssue, { space }, 'top')                             // component class, centered at the top
showPopup(tracker.component.CreateIssue, { space }, 'top')           // the same by id, from another plugin
showPopup(SelectPopup, { value: items }, eventToHTMLElement(ev), (id) => { if (id !== undefined) select(id) })
showPanel(view.component.EditDoc, doc._id, doc._class, 'content')    // document in the side panel
navigate(loc)                                                        // change the address
addNotification(title, subTitle, SimpleNotification, undefined, NotificationSeverity.Success)
```

- A popup closes with `dispatch('close', result)`. `undefined` means it was cancelled, so `onClose` must check for it.
- Export `canClose(): boolean` from a dialog to protect typed input from a click outside.
- Forward `on:close` and, when the size can change, `on:changeContent`.
- Refer to components of other plugins by id. Importing another plugin's component is fine when it comes from its `-resources` index, as with `view-resources` and `contact-resources`, but it joins the two bundles.

## Styles

Themes switch between light and dark by changing CSS variables. Use variables, never fixed colors.

```svelte
<!-- Good -->
<style lang="scss">
  .row {
    padding: var(--spacing-1) var(--spacing-2);
    color: var(--theme-content-color);
    border-bottom: 1px solid var(--theme-divider-color);
    border-radius: var(--small-BorderRadius);

    &:hover {
      background-color: var(--theme-button-hovered);
    }
  }
</style>

<!-- Bad: unreadable in the other theme, does not follow the font size setting -->
<style lang="scss">
  .row { padding: 8px 16px; color: #333; background: white; }
</style>
```

| Purpose | Variables |
| --- | --- |
| Text, strongest to weakest | `--theme-caption-color`, `--theme-content-color`, `--theme-dark-color`, `--theme-darker-color` |
| Surfaces | `--theme-bg-color`, `--theme-panel-color`, `--theme-popup-color`, `--theme-comp-header-color`, `--theme-navpanel-color` |
| Lines | `--theme-divider-color`, `--theme-popup-divider`, `--theme-button-border` |
| Buttons and rows | `--theme-button-default`, `--theme-button-hovered`, `--theme-button-pressed` |
| Meaning | `--theme-error-color`, `--theme-warning-color`, `--theme-state-positive-color`, `--theme-state-negative-color`, `--theme-link-color` |
| Spacing | `--spacing-0_5` (0.25rem), `--spacing-1` (0.5rem), `--spacing-2` (1rem), `--spacing-3` (1.5rem) |
| Corners | `--extra-small-BorderRadius`, `--small-BorderRadius`, `--medium-BorderRadius` |

Newer components use the `--global-*` variables. Follow the file you are in. Definitions: `packages/theme/styles/_colors.scss`, `_lumia-colors.scss` and `_vars.scss`; a new variable needs a value for both themes.

**Global classes** (`packages/theme/styles`) save most layout code: `flex-row-center`, `flex-col`, `flex-between`, `flex-grow`, `flex-no-shrink`, `flex-gap-2`, `overflow-label` (cut long text with dots), `clear-mins` (allow shrinking), `fs-title`, `content-dark-color`, `mt-2`, `p-4`. Settings and other full pages use `hulyComponent` with `hulyComponent-content__column`.

Use `rem`, not `px`, for sizes. Component styles are scoped; use `:global(...)` only inside a scoped selector.

## Texts

```svelte
<Label label={tracker.string.StopTimerOnIssue} params={{ issue: identifier }} />
<EditBox placeholder={tracker.string.IssueTitlePlaceholder} bind:value={title} />
```

- Outside markup: `await translate(tracker.string.IssueCreated, {}, $themeStore.language)`, or `translateCB` with a callback in reactive code.
- Plural in the language file: `"{count, plural, one {# issue} other {# issues}}"`. Do not join translated pieces with `+`; word order differs between languages.
- An apostrophe starts a quote in ICU texts and can hide a `{placeholder}` after it. Use `’` in translations (fixed in 465b35229 for French).
- Text from a user inside an `IntlString` field: `getEmbeddedLabel(text)`.
- Icon-only buttons need `showTooltip` or `ariaLabel`, which is also their name for screen readers.

## Stores

- Shared state goes into a `writable` or `derived` in a `.ts` file of the `-resources` package, named `...Store`.
- Useful ones: `themeStore` and `deviceOptionsStore` (`ui`, screen size and mobile), `employeeByIdStore`, `employeeByPersonIdStore`, `permissionsStore` (`contact-resources`), `statusStore`, `focusStore`, `selectionStore` (`view-resources`), `location` (`ui`).
- Subscribe with `$store` in components. A manual `subscribe` needs its `unsubscribe` in `onDestroy`.
- After changing a `Map` or object in a store, set it again, or nobody is told.

## Lists, focus and selection

`ListSelectionProvider` (`plugins/view-resources/src/selection.ts`) handles the keyboard in tables, lists and boards. It moves through the order that is **displayed**, not the order of the query result. A new list view must pass its rows to a provider, react to `focusStore`, and call `scrollIntoView` for the focused row. `ListView.svelte` and `Table.svelte` show how. Directions are `'vertical'` and `'horizontal'`.

## Permissions in the UI

```ts
import { AccountRole, getCurrentAccount, hasAccountRole } from '@hcengineering/core'
import { permissionsStore } from '@hcengineering/contact-resources'
import { canChangeDoc, canCreateObject, canRemoveDoc } from '@hcengineering/view-resources'

const isAdmin = hasAccountRole(getCurrentAccount(), AccountRole.Maintainer)
$: readonly = !canChangeDoc(doc._class, doc.space, $permissionsStore)
```

This makes the screen honest. It protects nothing; the server must check too (`server.md`).

## Phones and touch

`$deviceOptionsStore.isMobile` tells the layout. Controls that appear on hover are unreachable on touch screens; show them always when there is no hover (836a74977). Check narrow panes too: the side panel can be small on a large screen.

## Checks before you finish

1. `rushx svelte-check` in the package. `validate` does not look into `.svelte` files.
2. Both themes, one narrow width, a long text, an empty result.
3. Open and close the component twice and change its props while it is open: this finds missing `unsubscribe` and stale answers.
4. No plain text in the markup, no `console.log`, no new color.

Some packages have no `svelte-check` script and CI skips them: `bitrix`, `board`, `global-profile`, `guest`, `hr`, `lead`, `login`, `onboard`, `products`, `questions`, `recruit`, `request`, `training` and `workbench` (all `-resources`). There, run:

```bash
PATH="$PWD/node_modules/.bin:$PATH" do-svelte-check
```
