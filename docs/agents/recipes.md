<!-- SPDX-License-Identifier: EPL-2.0 -->

# Recipes

Steps for the common changes, with all layers. Two kinds of code appear here:

- **From this repository**, with the path. Open the file for the full context.
- **The example plugin `bookmark`.** It does not exist in the repository. It was written for this guide and passed `validate`, `svelte-check`, its tests, `rush check` and the builds of the transactor and the web app. It shows how the pieces fit, in the smallest complete form: a class with a table, dialog, action, settings page, notifications, trigger, validator and migration.

After any recipe, run the checks in `AGENTS.md`, section 3.

**Contents:** 1 Text · 2 Icon · 3 Field · 4 Class · 5 Mixin · 6 Collection · 7 Table, list, viewlet · 8 Application and navigation · 9 Action and context menu · 10 Dialog and popup · 11 Settings page · 12 Notifications · 13 Search · 14 Trigger · 15 Validator · 16 Roles and permissions · 17 Data migration · 18 Account method and table · 19 Service endpoint · 20 Setting that reaches the browser · 21 New plugin · 22 Desktop app

**Imports in models:** decorators, types and `Builder` from `@hcengineering/model`; `core` and the base classes `TDoc`, `TAttachedDoc`, `TClass`, `TSpace` from `@hcengineering/model-core`; `view` and `createAction` from `@hcengineering/model-view`; `workbench` from `@hcengineering/model-workbench`; the ids of the plugin itself from `./plugin`.

## Where an id is declared

Every recipe adds ids. Choose the place once:

| Used by | Declare in |
| --- | --- |
| The model and other packages: classes, mixins, shared texts, components opened by other plugins | `plugins/X/src` (`plugin(xId, {...})`) |
| Only the UI of X | `plugins/X-resources/src/plugin.ts` (`mergeIds(xId, x, {...})`) |
| Only the model: viewlets, actions, labels of fields | `models/X/src/plugin.ts`. It merges the one from `X-resources`, so it knows all of them |
| Server functions | `server-plugins/X/src/index.ts` |

A name declared twice in the same kind throws `'identify' overwrites ...` when the module loads.

## 1. Text

1. Declare the id: `StopTimer: '' as IntlString` under `string`.
2. Add the key to all files in `plugins/X-assets/lang` and translate it yourself into each language: `cs de en es fr it ja ko pl pt pt-br ru tr zh`. The root key is `"string"` (or `"status"` for `StatusCode`s). Keep the order of `en.json` and the same placeholders.

   ```json
   {
     "string": {
       "TimerRunningOnIssue": "Timer running on {issue}",
       "Results": "{count, plural, =0 {Nothing found} one {# result} other {# results}}"
     }
   }
   ```
3. Use it: `<Label label={tracker.string.TimerRunningOnIssue} params={{ issue }} />`.
4. If the server sends the text (mail, push), the plugin's English file must be in `server/server-pipeline/src/internationalization.ts`, or in `registerExtraServerStringLoaders` for our plugins.

Change the JSON files as text or with a script that keeps indentation. b2d48d40c rewrote `ko.json` completely by accident; such a diff conflicts with every upstream change.

Real example: 465b35229. Check: `rushx test` in the `-assets` package.

## 2. Icon

1. `<symbol id="bookmark" viewBox="0 0 16 16">...</symbol>` in `plugins/X-assets/assets/icons.svg`. No fixed `fill` color, so that it follows the theme.
2. Id under `icon` in `plugins/X/src`: `Bookmark: '' as Asset`.
3. In `plugins/X-assets/src/index.ts`:

```ts
import bookmark from '@hcengineering/bookmark'
import { loadMetadata } from '@hcengineering/platform'

const icons = require('../assets/icons.svg') as string // eslint-disable-line
loadMetadata(bookmark.icon, {
  Bookmark: `${icons}#bookmark`
})
```

## 3. Field

Real example: `defaultAssignee` and `issueFieldRequirements` of a tracker project (b2d48d40c).

1. `plugins/tracker/src/index.ts`, the interface. Optional, because existing documents do not have it:

   ```ts
   export interface Project extends TaskProject, IconProps {
     defaultAssignee?: Ref<Employee>
     /** Optional per-field requirements for new and moved issues. Only an explicit true enables a requirement. */
     issueFieldRequirements?: Record<string, boolean>
   }
   ```
2. `models/tracker/src/types.ts`, the class:

   ```ts
   @Prop(TypeRef(contact.mixin.Employee), tracker.string.DefaultAssignee)
   defaultAssignee!: Ref<Employee>

   @Prop(TypeRecord(), tracker.string.Assignee)
   @Hidden()
   issueFieldRequirements?: Record<string, boolean>
   ```
3. Text for the label (recipe 1).
4. The dialogs and editors that write it.
5. Required for old documents too? Then a migration (recipe 17).

What the decorators do:

| Decorator | Effect |
| --- | --- |
| `@Prop(type, label)` | Registers the attribute: activity feed, filters, automatic editors and notification types use it. A field without `@Prop` is stored, but nothing knows it |
| `@Index(IndexKind.FullText)` | Goes into the search index |
| `@Index(IndexKind.Indexed)` | Database index |
| `@Hidden()` | Not shown in attribute lists |
| `@ReadOnly()` | Shown without an editor |

Types: `TypeString`, `TypeNumber`, `TypeBoolean`, `TypeDate`, `TypeTimestamp`, `TypeRef(class)`, `TypeMarkup` (formatted text in the document), `TypeCollaborativeDoc` (common editing, content in storage), `TypeEnum`, `TypeRecord`, `ArrOf(type)`, `Collection(class)`, `TypeRank`, `TypeAccountUuid`, `TypePersonId`.

An attribute without a presenter for its type stays empty in tables. Presenters and editors belong to the type's class: `view.mixin.AttributePresenter`, `view.mixin.AttributeEditor`.

## 4. Class

1. Interface and id in `plugins/bookmark/src/index.ts`:

```ts
import type { AccountUuid, Class, CollectionSize, Doc, Mixin, Ref } from '@hcengineering/core'
import type { Asset, IntlString, Plugin } from '@hcengineering/platform'
import { plugin } from '@hcengineering/platform'
import type { AnyComponent } from '@hcengineering/ui'

/** @public */
export interface Bookmark extends Doc {
  title: string
  url: string
  pinned?: boolean
  comments?: CollectionSize<Doc>
}

/** @public */
export interface RatedBookmark extends Bookmark {
  rating: number
  ratedBy?: AccountUuid
}

/** @public */
export const bookmarkId = 'bookmark' as Plugin

/** @public */
export default plugin(bookmarkId, {
  class: {
    Bookmark: '' as Ref<Class<Bookmark>>
  },
  mixin: {
    RatedBookmark: '' as Ref<Mixin<RatedBookmark>>
  },
  icon: {
    Bookmark: '' as Asset
  },
  string: {
    Bookmark: '' as IntlString,
    Bookmarks: '' as IntlString
  },
  component: {
    CreateBookmark: '' as AnyComponent
  },
  app: {
    Bookmark: '' as Ref<Doc>
  }
})
```

2. The class in `models/bookmark/src/index.ts`. `@UX(label, icon, shortLabel, sortingKey, filteringKey, pluralLabel)`:

```ts
export const DOMAIN_BOOKMARK = 'bookmark' as Domain

@Model(bookmark.class.Bookmark, core.class.Doc, DOMAIN_BOOKMARK)
@UX(bookmark.string.Bookmark, bookmark.icon.Bookmark, undefined, 'title', undefined, bookmark.string.Bookmarks)
export class TBookmark extends TDoc implements Bookmark {
  @Prop(TypeString(), bookmark.string.Title)
  @Index(IndexKind.FullText)
  title!: string

  @Prop(TypeString(), bookmark.string.Url)
  url!: string

  @Prop(TypeBoolean(), bookmark.string.Pinned)
  pinned?: boolean

  @Prop(Collection(chunter.class.ChatMessage), chunter.string.Comments)
  comments?: number
}
```

3. Register it and decide the basics in `createModel`:

```ts
export function createModel (builder: Builder): void {
  builder.createModel(TBookmark, TRatedBookmark)

  builder.mixin(bookmark.class.Bookmark, core.class.Class, view.mixin.ObjectPresenter, {
    presenter: bookmark.component.BookmarkPresenter
  })

  // Activity feed with a comment box
  builder.mixin(bookmark.class.Bookmark, core.class.Class, activity.mixin.ActivityDoc, {})
  builder.createDoc(activity.class.ActivityExtension, core.space.Model, {
    ofClass: bookmark.class.Bookmark,
    components: { input: { component: chunter.component.ChatMessageInput } }
  })
  // ...
}
```

   - **Guests** cannot create it, because the class has no `TxAccessLevel` mixin for them (recipe 16). 
   - **Rules:** decide who may create, change and remove it, and enforce that on the server (recipe 15).
   - **`ObjectPresenter`** shows the document in tables, mentions and links. Without it, tables report `object presenter not found for class=...`.
   - **`ActivityDoc`** switches on the activity feed; the extension adds the comment box. Leave both out for technical data.

4. The presenter, `plugins/bookmark-resources/src/components/BookmarkPresenter.svelte`:

```svelte
<script lang="ts">
  import { Bookmark } from '@hcengineering/bookmark'
  import { Icon } from '@hcengineering/ui'
  import { DocNavLink, ObjectMention } from '@hcengineering/view-resources'
  import bookmark from '../plugin'

  export let value: Bookmark | undefined
  export let inline: boolean = false
</script>

{#if value}
  {#if inline}
    <ObjectMention object={value} />
  {:else}
    <DocNavLink object={value}>
      <div class="flex-presenter">
        <div class="icon"><Icon icon={bookmark.icon.Bookmark} size={'small'} /></div>
        <span class="label overflow-label">{value.title}</span>
      </div>
    </DocNavLink>
  {/if}
{/if}
```

Useful further mixins, all from `view.mixin`: `ObjectTitle` and `ObjectIdentifier` (text for links and search), `ObjectEditor` (full editor), `ObjectPanel` (own side panel), `ClassFilters` (which filters are offered), `IgnoreActions` (hide standard menu entries that make no sense), `LinkProvider` (address of a document).

A small table should switch off default indexes, as `models/gif/src/index.ts` does with `core.class.DomainIndexConfiguration`. A new domain creates its table by itself.

**Subclass of an existing class:** pass the parent as second argument and no domain: `@Model(recruit.class.Applicant, task.class.Task)`.

## 5. Mixin

Use it to add fields to a class that belongs to another plugin, or that only some documents have.

1. Interface that extends the base, id under `mixin` (`RatedBookmark` above).
2. In the model:

```ts
@Mixin(bookmark.mixin.RatedBookmark, bookmark.class.Bookmark)
@UX(bookmark.string.Rating)
export class TRatedBookmark extends TBookmark implements RatedBookmark {
  @Prop(TypeNumber(), bookmark.string.Rating)
  rating!: number

  @Prop(TypeAccountUuid(), bookmark.string.Rating)
  ratedBy?: AccountUuid
}
```

3. Write and read:

   ```ts
   await client.createMixin(doc._id, doc._class, doc.space, bookmark.mixin.RatedBookmark, { rating: 5 })
   await client.updateMixin(doc._id, doc._class, doc.space, bookmark.mixin.RatedBookmark, { rating: 4 })

   const h = client.getHierarchy()
   if (h.hasMixin(doc, bookmark.mixin.RatedBookmark)) {
     const rating = h.as(doc, bookmark.mixin.RatedBookmark).rating
   }
   ```

- Fields are stored under the mixin id. In a migration, the path is `[bookmark.mixin.RatedBookmark + '.rating']`.
- `h.as()` returns a proxy. `'rating' in proxy` and spreading it do not work; read the property.
- `findAll(bookmark.mixin.RatedBookmark, { rating: 5 })` finds only documents with the mixin.

Real example: `Candidate` in `models/recruit/src/types.ts`, written in `CreateCandidate.svelte`.

## 6. Collection

A document that belongs to a parent: comments, time reports, variants. Real example: `Product` and `Variant` in `plugins/inventory` and `models/inventory`.

1. The child extends `AttachedDoc`; its class uses `TAttachedDoc`:

   ```ts
   @Model(inventory.class.Variant, core.class.AttachedDoc, DOMAIN_INVENTORY)
   @UX(inventory.string.Variant, inventory.icon.Variant, undefined, 'name', undefined, inventory.string.Variants)
   export class TVariant extends TAttachedDoc implements Variant {
     @Prop(TypeRef(inventory.class.Product), inventory.string.Product)
     declare attachedTo: Ref<Product>

     @Prop(TypeString(), core.string.Name)
     @Index(IndexKind.FullText)
     name!: string
   }
   ```
2. The parent gets a counter with the name of the collection. The server keeps it up to date:

   ```ts
   @Prop(Collection(inventory.class.Variant), inventory.string.Variants)
   variants?: number
   ```
3. Create, change and remove through the parent:

   ```ts
   await client.addCollection(
     inventory.class.Variant, product.space, product._id, product._class, 'variants', { name, sku }
   )
   await client.update(variant, { name })   // finds the parent itself
   await client.remove(variant)
   ```
4. An editor for the collection on the parent's page: `builder.mixin(inventory.class.Variant, core.class.Class, view.mixin.CollectionEditor, { editor: inventory.component.Variants })`.

Ready-made collections: `Collection(chunter.class.ChatMessage)` for comments, `Collection(attachment.class.Attachment)` for files, `Collection(tags.class.TagReference)` for labels.

## 7. Table, list, viewlet

A `Viewlet` describes one way to show a class. The user can choose columns and order, so do not build a table by hand.

```ts
builder.createDoc<Viewlet>(
  view.class.Viewlet,
  core.space.Model,
  {
    attachTo: bookmark.class.Bookmark,
    descriptor: view.viewlet.Table,
    config: ['', 'url', 'pinned', { key: 'comments', sortingKey: 'comments' }, 'modifiedOn'],
    configOptions: { sortable: true }
  },
  bookmark.viewlet.TableBookmark
)
```

- `descriptor`: `view.viewlet.Table`, `view.viewlet.List` (grouped rows), `task.viewlet.Kanban`, `tracker.viewlet.Gantt` and others.
- `config`: columns. `''` is the document itself (its `ObjectPresenter`), a field name uses the presenter of its type, `'$lookup.assignee'` shows a looked-up document. As an object: `{ key, label, presenter, props, displayProps, sortingKey }`.
- `options: { lookup: {...} }` loads related documents with the query.
- `viewOptions` adds grouping, ordering and switches. Without it there is no view menu (03bc09205):

   ```ts
   viewOptions: {
     groupBy: ['status', 'assignee', 'priority'],
     orderBy: [
       ['modifiedOn', SortingOrder.Descending],
       ['priority', SortingOrder.Ascending]
     ],
     other: [showColorsViewOption]
   }
   ```

Large example: `models/tracker/src/viewlets.ts`. Example with ordering only: `models/drive/src/index.ts`.

Several viewlets of one class and descriptor need different `variant`s. Users can save their own column choice; a new column in `config` does not appear for them until they reset it.

## 8. Application and navigation

An entry in the left bar with one page. `workbench.component.SpecialView` brings search, filters, the viewlet switch and the "create" button:

```ts
builder.createDoc(
  workbench.class.Application,
  core.space.Model,
  {
    label: bookmark.string.Bookmarks,
    icon: bookmark.icon.Bookmark,
    alias: bookmarkId,
    hidden: false,
    accessLevel: AccountRole.User,
    navigatorModel: {
      spaces: [],
      specials: [
        {
          id: 'all',
          label: bookmark.string.Bookmarks,
          icon: bookmark.icon.Bookmark,
          component: workbench.component.SpecialView,
          componentProps: {
            _class: bookmark.class.Bookmark,
            icon: bookmark.icon.Bookmark,
            label: bookmark.string.Bookmarks,
            createLabel: bookmark.string.CreateBookmark,
            createComponent: bookmark.component.CreateBookmark
          }
        }
      ]
    }
  },
  bookmark.app.Bookmark
)
```

- `accessLevel` hides the entry for lower roles. Hiding is not protection.
- `specials` are fixed pages, `spaces` lists spaces of a class (projects, teamspaces).
- The address is `/workbench/<workspace>/<alias>/<special id>`.
- The third element of a builder entry in `models/all` makes the plugin a module that owners can switch off; see `ConfigurablePlugin` in `models/all/src/extra.ts`.

Real examples: `models/inventory/src/index.ts` (small), `models/tracker/src/index.ts` (spaces).

## 9. Action and context menu

1. The function, in a `.ts` file that can be tested:

```ts
import type { Bookmark } from '@hcengineering/bookmark'
import type { Doc, TxOperations } from '@hcengineering/core'

export function isValidUrl (url: string): boolean {
  return /^https?:\/\/\S+$/.test(url.trim())
}

export async function togglePinned (client: TxOperations, docs: Doc | Doc[]): Promise<void> {
  const bookmarks = (Array.isArray(docs) ? docs : [docs]) as Bookmark[]
  const ops = client.apply(undefined, 'toggle-pinned')
  for (const doc of bookmarks) {
    await ops.update(doc, { pinned: !(doc.pinned ?? false) })
  }
  await ops.commit()
}
```

2. Return it from the default export under `actionImpl`:

```ts
import type { Doc } from '@hcengineering/core'
import type { Resources } from '@hcengineering/platform'
import { getClient } from '@hcengineering/presentation'
import BookmarkPresenter from './components/BookmarkPresenter.svelte'
import BookmarkSettings from './components/BookmarkSettings.svelte'
import CreateBookmark from './components/CreateBookmark.svelte'
import { togglePinned } from './utils'

export default async (): Promise<Resources> => ({
  component: {
    BookmarkPresenter,
    BookmarkSettings,
    CreateBookmark
  },
  actionImpl: {
    TogglePinned: async (docs: Doc | Doc[]) => {
      await togglePinned(getClient(), docs)
    }
  }
})
```

3. Ids in `models/bookmark/src/plugin.ts`: `action.TogglePinned` as `Ref<Action>`, `actionImpl.TogglePinned` as `ViewAction`.
4. Register it:

```ts
builder.createDoc(
  view.class.ActionCategory,
  core.space.Model,
  { label: bookmark.string.Bookmark, visible: true },
  bookmark.category.Bookmark
)

createAction(
  builder,
  {
    action: bookmark.actionImpl.TogglePinned,
    label: bookmark.string.Pin,
    icon: bookmark.icon.Bookmark,
    input: 'any',
    category: bookmark.category.Bookmark,
    target: bookmark.class.Bookmark,
    context: { mode: ['context', 'browser'], group: 'edit' }
  },
  bookmark.action.TogglePinned
)
```

| Field | Meaning |
| --- | --- |
| `input` | `'focus'`: one document; `'selection'`: several; `'any'`: both, so the function gets `Doc \| Doc[]`; `'none'`: no document |
| `target` | Class, including subclasses |
| `context.mode` | `'context'` (right click), `'browser'` (keyboard in a list), `'editor'`, `'panel'`, `'workbench'` |
| `context.group` | Position: `'create'`, `'edit'`, `'associate'`, `'copy'`, `'tools'`, `'remove'` |
| `query` | Only for documents that match |
| `visibilityTester` | Resource that decides, for example by permission |
| `keyBinding` | `['keyG->keyE']`, `['Meta + Enter']` |
| `override` | Replaces other actions |
| `secured` | Owners only, in the UI |

Ready actions need no code: `actionPopup` with `view.component.ValueSelector` and `view.actionImpl.ValueSelector` changes one field for all selected documents (see "SetPriority" in `models/tracker/src/actions.ts`); `view.actionImpl.UpdateDocument` sets a fixed value.

## 10. Dialog and popup

```svelte
<script lang="ts">
  import core from '@hcengineering/core'
  import { Card, getClientWithTxErrors } from '@hcengineering/presentation'
  import { EditBox } from '@hcengineering/ui'
  import bookmark from '../plugin'
  import { isValidUrl } from '../utils'

  let title = ''
  let url = ''

  const client = getClientWithTxErrors()

  export function canClose(): boolean {
    return title === '' && url === ''
  }

  async function create(): Promise<void> {
    await client.createDoc(bookmark.class.Bookmark, core.space.Workspace, { title: title.trim(), url: url.trim() })
  }
</script>

<Card
  label={bookmark.string.CreateBookmark}
  okAction={create}
  canSave={title.trim() !== '' && isValidUrl(url)}
  on:close
  on:changeContent
>
  <div class="flex-col flex-gap-2">
    <EditBox bind:value={title} placeholder={bookmark.string.Title} kind={'large-style'} autoFocus />
    <EditBox bind:value={url} placeholder={bookmark.string.Url} />
  </div>
</Card>
```

What matters here:

- `getClientWithTxErrors()`: if the server refuses, `Card` stays open and shows the error.
- `on:close` is forwarded, so the popup closes. `canClose` protects typed text.
- `canSave` needs valid input. The server checks again (recipe 15).
- For several related changes use `client.apply()` in the function, so that all or none are stored.

Open it:

```ts
import { showPopup, eventToHTMLElement } from '@hcengineering/ui'

showPopup(CreateBookmark, {}, 'top')                                     // dialog
showPopup(bookmark.component.CreateBookmark, {}, 'top')                  // from another plugin, by id
showPopup(MessageBox, { label, message, dangerous: true, action: async () => { await client.remove(doc) } })
```

For a dialog without the look of `Card`: `Modal` (`type-popup`, `type-aside`) or `ModernDialog` from `ui`. Lists in a small popup: `SelectPopup`, `DropdownLabelsPopup`. Large real example: `CreateIssue.svelte`; with a collection: `plugins/inventory-resources/src/components/CreateProduct.svelte`.

## 11. Settings page

1. The page:

```svelte
<script lang="ts">
  import { createQuery } from '@hcengineering/presentation'
  import { Breadcrumb, Header, Label, Scroller } from '@hcengineering/ui'
  import bookmark from '../plugin'

  let count = 0

  const query = createQuery()
  query.query(
    bookmark.class.Bookmark,
    {},
    (res) => {
      count = res.total
    },
    { limit: 1, total: true }
  )
</script>

<div class="hulyComponent">
  <Header adaptive={'disabled'}>
    <Breadcrumb icon={bookmark.icon.Bookmark} label={bookmark.string.Bookmarks} size={'large'} isCurrent />
  </Header>
  <div class="hulyComponent-content__column content">
    <Scroller align={'center'} padding={'var(--spacing-3)'} bottomPadding={'var(--spacing-3)'}>
      <div class="hint"><Label label={bookmark.string.SettingsHint} params={{ count }} /></div>
    </Scroller>
  </div>
</div>

<style lang="scss">
  .hint {
    color: var(--theme-dark-color);
  }
</style>
```

2. The entry:

```ts
builder.createDoc(setting.class.WorkspaceSettingCategory, core.space.Model, {
  name: 'bookmarks',
  label: bookmark.string.Bookmarks,
  icon: bookmark.icon.Bookmark,
  component: bookmark.component.BookmarkSettings,
  group: 'settings-editor',
  role: AccountRole.Maintainer,
  order: 5020
})
```

- `setting.class.WorkspaceSettingCategory` for the workspace, `setting.class.SettingsCategory` for personal settings.
- `role` is the lowest role that sees the page; `adminOnly` is for administrators of the installation; `feature` lets `DISABLED_FEATURES` hide it.
- `order` must be unused: `models/all/src/__tests__/settings-order.test.ts` fails otherwise. Print the used ones: `grep -rn "order: " models/*/src/index.ts`.
- `keywords` helps the settings search.

3. **Where to store the values:**

| Kind | Store as | Example |
| --- | --- | --- |
| For the workspace, everyone may read | One document with a fixed id in your domain, in `core.space.Workspace`; a rule on the server for who may write | `GifSettings`, `saveGifSetting.ts`, `GifMiddleware` |
| For the workspace, owners write | A class in `DOMAIN_CONFIGURATION`; `ConfigurationMiddleware` checks | `models/setting/src/index.ts` |
| Personal | `preference.class.Preference` in `DOMAIN_PREFERENCE` | `models/preference/src/index.ts` |
| On this device only | `localStorage` | |
| Secret (API key) | Not in the workspace: every member can read documents of the workspace space. On the server, for example as an integration secret in the account service | `integrationSecret` in `server/account/src` |

Real example: `plugins/gif-resources/src/components/settings/SettingsGifTable.svelte`.

## 12. Notifications

For changes of a document, no server code is needed:

```ts
builder.createDoc(
  notification.class.NotificationGroup,
  core.space.Model,
  { label: bookmark.string.Bookmarks, icon: bookmark.icon.Bookmark, objectClass: bookmark.class.Bookmark },
  bookmark.ids.NotificationGroup
)
builder.createDoc(core.class.ClassCollaborators, core.space.Model, {
  attachedTo: bookmark.class.Bookmark,
  fields: ['createdBy']
})
generateClassNotificationTypes(
  builder,
  bookmark.class.Bookmark,
  bookmark.ids.NotificationGroup,
  [],
  ['comments', 'url']
)
```

- `ClassCollaborators.fields` says who follows a document: fields with a person, employee or `PersonId`. Others follow by commenting, being mentioned, or by hand.
- `generateClassNotificationTypes` makes one type per attribute, so call it after `builder.createModel`. The last list is switched on by default, the one before is left out completely.
- The class needs `activity.mixin.ActivityDoc`.

An own type, with own text and channel settings, is a `notification.class.NotificationType` document; see `AssigneeNotification` in `models/tracker/src/index.ts`. A condition in code goes into `serverNotification.mixin.TypeMatch` (`models/server-tracker/src/index.ts`).

For an event that is not a change of a document, create a `CommonInboxNotification` in a trigger with `getCommonNotificationTxes` from `server-notification-resources`. Example: `server-plugins/love-resources/src/index.ts`.

Text and link in mails and push messages come from `serverNotification.mixin.TextPresenter` and `HTMLPresenter`: `models/server-inventory/src/index.ts` and `server-plugins/inventory-resources/src/index.ts` are the smallest example.

## 13. Search

1. `@Index(IndexKind.FullText)` on the fields.
2. In `models/server-X/src/index.ts`, what a result shows:

   ```ts
   builder.mixin(tracker.class.Milestone, core.class.Class, serverCore.mixin.SearchPresenter, {
     searchIcon: tracker.icon.Milestone,
     title: [['label']]
   })
   ```
3. In `models/X/src/index.ts`, a category for the search window and for mentions: `presentation.class.ObjectSearchCategory` with `classToSearch`, `context: ['search', 'mention', 'spotlight']` and a `query` function. Example: `IssueCategory` in `models/tracker/src/index.ts`.
4. Documents that exist already: `client.reindex(DOMAIN, [class])` in a migration.

Search inside a list needs only step 1.

## 14. Trigger

1. Ids in `server-plugins/bookmark/src/index.ts`:

```ts
import type { Plugin, Resource } from '@hcengineering/platform'
import { plugin } from '@hcengineering/platform'
import type { TriggerFunc, TxValidatorFunc } from '@hcengineering/server-core'

/** @public */
export const serverBookmarkId = 'server-bookmark' as Plugin

/** @public */
export default plugin(serverBookmarkId, {
  trigger: {
    OnBookmarkCreate: '' as Resource<TriggerFunc>
  },
  validator: {
    ValidateBookmark: '' as Resource<TxValidatorFunc>
  }
})
```

2. Code in `server-plugins/bookmark-resources/src/index.ts`. It must be in the default export:

```ts
import type { Bookmark } from '@hcengineering/bookmark'
import core, {
  type Doc,
  type Tx,
  type TxCreateDoc,
  type TxCUD,
  TxProcessor,
  type TxUpdateDoc
} from '@hcengineering/core'
import platform, { PlatformError, Severity, Status } from '@hcengineering/platform'
import type { TriggerControl, TxValidatorControl } from '@hcengineering/server-core'

/** Uses the address as the title of a bookmark that was created without one. */
export async function OnBookmarkCreate (txes: Tx[], control: TriggerControl): Promise<Tx[]> {
  const result: Tx[] = []
  for (const tx of txes) {
    const doc = TxProcessor.createDoc2Doc(tx as TxCreateDoc<Bookmark>)
    if (doc.title !== '') continue
    result.push(control.txFactory.createTxUpdateDoc(doc._class, doc.space, doc._id, { title: doc.url }))
  }
  return result
}

/** Rejects addresses that are not http or https, whatever client sent them. */
export async function ValidateBookmark (txes: TxCUD<Doc>[], control: TxValidatorControl): Promise<void> {
  for (const tx of txes) {
    let url: unknown
    if (tx._class === core.class.TxCreateDoc) url = (tx as TxCreateDoc<Bookmark>).attributes.url
    else if (tx._class === core.class.TxUpdateDoc) url = (tx as TxUpdateDoc<Bookmark>).operations.url
    else continue
    if (url === undefined && tx._class === core.class.TxUpdateDoc) continue
    if (typeof url !== 'string' || !/^https?:\/\//.test(url)) {
      throw new PlatformError(new Status(Severity.ERROR, platform.status.BadRequest, {}))
    }
  }
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export default async () => ({
  trigger: { OnBookmarkCreate },
  validator: { ValidateBookmark }
})
```

3. Registration in `models/server-bookmark/src/index.ts`:

```ts
import bookmark from '@hcengineering/bookmark'
import core from '@hcengineering/core'
import type { Builder } from '@hcengineering/model'
import serverBookmark from '@hcengineering/server-bookmark'
import serverCore from '@hcengineering/server-core'

export { serverBookmarkId } from '@hcengineering/server-bookmark'

export function createModel (builder: Builder): void {
  builder.createDoc(serverCore.class.Trigger, core.space.Model, {
    trigger: serverBookmark.trigger.OnBookmarkCreate,
    txMatch: {
      _class: core.class.TxCreateDoc,
      objectClass: bookmark.class.Bookmark
    }
  })

  builder.createDoc(serverCore.class.TxValidator, core.space.Model, {
    validator: serverBookmark.validator.ValidateBookmark,
    objectClass: bookmark.class.Bookmark
  })
}
```

4. Location: `addLocation(serverBookmarkId, () => import('@hcengineering/server-bookmark-resources'))` (recipe 21). Without it the transactor logs `NoLocationForPlugin` as an unhandled rejection at the start of each workspace, and the trigger never runs.
5. Test:

```ts
import bookmark, { type Bookmark } from '@hcengineering/bookmark'
import core, { type PersonId, type Ref, TxFactory, type TxUpdateDoc } from '@hcengineering/core'
import type { TriggerControl, TxValidatorControl } from '@hcengineering/server-core'
import { OnBookmarkCreate, ValidateBookmark } from '..'

const factory = new TxFactory('user' as PersonId)
const id = 'b1' as Ref<Bookmark>

function create (title: string, url: string): ReturnType<typeof factory.createTxCreateDoc<Bookmark>> {
  return factory.createTxCreateDoc(bookmark.class.Bookmark, core.space.Workspace, { title, url }, id)
}

describe('OnBookmarkCreate', () => {
  const control = { txFactory: factory } as unknown as TriggerControl

  it('fills an empty title', async () => {
    const [tx] = await OnBookmarkCreate([create('', 'https://a.b')], control)
    expect(tx).toMatchObject({ _class: core.class.TxUpdateDoc, objectId: id })
    expect((tx as TxUpdateDoc<Bookmark>).operations).toEqual({ title: 'https://a.b' })
  })

  it('keeps a given title', async () => {
    expect(await OnBookmarkCreate([create('A', 'https://a.b')], control)).toEqual([])
  })
})

describe('ValidateBookmark', () => {
  const control = {} as unknown as TxValidatorControl

  it('accepts https and rejects other schemes', async () => {
    await expect(ValidateBookmark([create('A', 'https://a.b')], control)).resolves.toBeUndefined()
    // eslint-disable-next-line no-script-url
    await expect(ValidateBookmark([create('A', 'javascript:alert(1)')], control)).rejects.toThrow()
  })

  it('checks an update only when it changes the address', async () => {
    const rename = factory.createTxUpdateDoc(bookmark.class.Bookmark, core.space.Workspace, id, { title: 'B' })
    const move = factory.createTxUpdateDoc(bookmark.class.Bookmark, core.space.Workspace, id, { url: 'ftp://x' })
    await expect(ValidateBookmark([rename], control)).resolves.toBeUndefined()
    await expect(ValidateBookmark([move], control)).rejects.toThrow()
  })
})
```

Read `server.md` for loops, collections, removed documents and async triggers. Real examples: `models/server-time/src/index.ts` with `server-plugins/time-resources/src/index.ts`.

## 15. Validator

It is the second function in the code above, `ValidateBookmark`, with the registration as `serverCore.class.TxValidator`.

A rule about the stored document, for example "only the author or a maintainer may change it":

```ts
export async function ValidateAuthor (txes: TxCUD<Doc>[], control: TxValidatorControl): Promise<void> {
  if (hasAccountRole(control.account, AccountRole.Maintainer)) return
  for (const tx of txes) {
    if (tx._class === core.class.TxCreateDoc) continue
    const doc = await control.current(tx)
    if (doc?.createdBy === undefined || !control.account.socialIds.includes(doc.createdBy)) {
      throw new PlatformError(new Status(Severity.ERROR, platform.status.Forbidden, {}))
    }
  }
}
```

`createdBy` is a social id, so compare with `account.socialIds`, not with `account.uuid`. Real example: `validateRatings` in `server-plugins/rating/src/index.ts`. Reference: `docs/tx-validators.md`.

## 16. Roles and permissions

Choose the smallest tool:

**Guests may create it.** In the model. The mixin is only about guests, and only the value `Guest` has an effect:

```ts
builder.mixin(chunter.class.ChatMessage, core.class.Class, core.mixin.TxAccessLevel, {
  createAccessLevel: AccountRole.Guest,
  updateAccessLevel: AccountRole.Guest
})
```

**Owners decide whether guests may create it.** A `core.class.ClassPermission` and a `core.class.ModulePermissionGroup`; see `GuestIssueClassPermission` in `models/tracker/src/index.ts`. It appears in the settings under guest permissions.

**A right inside a space**, given to roles of a space type:

```ts
builder.createDoc(core.class.Permission, core.space.Model, {
  label: tracker.string.ForbidCreateProjectPermission,
  txClass: core.class.TxCreateDoc,
  objectClass: tracker.class.Project,
  forbid: true,
  scope: 'workspace',
  description: tracker.string.ForbidCreateProjectPermissionDescription
}, tracker.permission.ForbidCreateProject)
```

Add it to `availablePermissions` of the `SpaceTypeDescriptor`. Example with several: `models/document/src/permissions.ts`. The server enforces it; the UI asks `checkPermission(client, permission, space)`.

**Everything else:** a validator. Every class needs its own server-side rules for who may create, change and remove its documents. Test them with a user who should be refused.

Test with the lowest role that should succeed and the highest that should be refused.

## 17. Data migration

```ts
import { type Bookmark, bookmarkId } from '@hcengineering/bookmark'
import {
  type MigrateOperation,
  type MigrationClient,
  type MigrationUpgradeClient,
  tryMigrate
} from '@hcengineering/model'
import { DOMAIN_BOOKMARK } from '.'
import bookmark from './plugin'

async function fillPinned (client: MigrationClient): Promise<void> {
  await client.update<Bookmark>(
    DOMAIN_BOOKMARK,
    { _class: bookmark.class.Bookmark, pinned: { $exists: false } },
    { pinned: false }
  )
}

export const bookmarkOperation: MigrateOperation = {
  async migrate (client: MigrationClient, mode): Promise<void> {
    await tryMigrate(mode, client, bookmarkId, [
      {
        state: 'fill-pinned',
        mode: 'upgrade',
        func: fillPinned
      }
    ])
  },
  async upgrade (state: Map<string, Set<string>>, client: () => Promise<MigrationUpgradeClient>): Promise<void> {}
}
```

And its test:

```ts
import core, { type MigrationState } from '@hcengineering/core'
import type { MigrationClient } from '@hcengineering/model'
import bookmark, { bookmarkOperation, DOMAIN_BOOKMARK } from '..'

function createClient (done: string[] = []): MigrationClient {
  return {
    migrateState: new Map([['bookmark', new Set(done)]]),
    logger: { log: jest.fn(), error: jest.fn() },
    update: jest.fn(async () => {}),
    create: jest.fn(async () => {})
  } as unknown as MigrationClient
}

describe('bookmark migration', () => {
  it('fills only documents without the field and records the state', async () => {
    const client = createClient()
    await bookmarkOperation.migrate(client, 'upgrade')

    expect(client.update).toHaveBeenCalledWith(
      DOMAIN_BOOKMARK,
      { _class: bookmark.class.Bookmark, pinned: { $exists: false } },
      { pinned: false }
    )
    const [, state] = jest.mocked(client.create).mock.calls[0]
    expect(state as unknown as MigrationState).toMatchObject({
      _class: core.class.MigrationState,
      state: 'fill-pinned'
    })
    expect(client.logger.error).not.toHaveBeenCalled()
  })

  it('does not run twice', async () => {
    const client = createClient(['fill-pinned'])
    await bookmarkOperation.migrate(client, 'upgrade')
    expect(client.update).not.toHaveBeenCalled()
  })
})
```

Choose the phase:

| | `migrate` with `tryMigrate` | `upgrade` with `tryUpgrade` |
| --- | --- | --- |
| Works on | raw tables: `client.update(DOMAIN, query, changes)`, `traverse`, `bulk`, `move`, `deleteMany` | normal client: `TxOperations`, `createOrUpdate` |
| Triggers, activity, live updates | no | yes |
| For | changing many documents, renaming fields, moving between domains | creating default documents, spaces, categories |

Rules:

- `state` is new and unique within the plugin, and stays forever. Changing the function of a finished state has no effect on workspaces that ran it.
- `mode: 'upgrade'` skips it for new workspaces; `'create'` runs only there. Without `mode` it runs in both. Defaults for new and existing workspaces need no `mode`.
- Safe to repeat: query only what still needs the change, use fixed ids for created documents.
- An error is logged and the upgrade goes on without your change. Do not rely on a later step having its result.
- Large tables: `const it = await client.traverse(...)`, `it.next(1000)` in a loop, `client.bulk(...)`, and `it.close()` in `finally`. Example: `migrateSpaceRanks` in `foundations/core/packages/model/src/migration.ts`.
- Works on all databases: no SQL.
- Custom fields and types of a workspace are model transactions in `DOMAIN_MODEL_TX`. Renaming a class or mixin must change those as well; `migrateDefaultTypeMixins` in `models/lead/src/migration.ts` shows it.
- Register the operation in `models/all` (`extraMigrateOperations` for our plugins).
- It runs on existing workspaces only after `common/scripts/version.txt` was raised. Ask before raising it, and mention the migration in your report.

## 18. Account method and table

For data about accounts and workspaces rather than inside a workspace. Real example: `updateWorkspaceRole`.

**Method**

1. `server/account/src/operations.ts`:

   ```ts
   export async function changeUsername (
     ctx: MeasureContext,
     db: AccountDB,
     branding: Branding | null,
     token: string,
     params: { first: string, last?: string }
   ): Promise<void> {
     const { first, last } = params
     if (first == null || first === '') {
       throw new PlatformError(new Status(Severity.ERROR, platform.status.BadRequest, {}))
     }
     const { account } = decodeTokenVerbose(ctx, token)
     await db.person.update({ uuid: account }, { firstName: first, lastName: last ?? '' })
   }
   ```
2. In the same file: the name in the `AccountMethods` type and `changeUsername: wrap(changeUsername)` in `getMethods`. Methods for other services go to `serviceOperations.ts`, which has its own pair.
3. `foundations/core/packages/account-client/src/client.ts`: the signature in the `AccountClient` interface and the call:

   ```ts
   async updateWorkspaceRole (targetAccount: string, targetRole: AccountRole): Promise<void> {
     const request = {
       method: 'updateWorkspaceRole' as const,
       params: { targetAccount, targetRole }
     }
     await this.rpc(request)
   }
   ```
4. Checks: account from the token, role with `db.getWorkspaceRole`, `assertString` for ids.
5. Tests in `server/account/src/__tests__/operations.test.ts`: allowed, forbidden, bad input.

**Table or column**, as in 0be963206:

1. Type in `server/account/src/types.ts`.
2. A function at the end of `collections/postgres/migrations.ts`, listed last in `getMigrations`:

   ```ts
   // Added in this repository. The key has no version number, so it cannot clash with one added upstream.
   function getTfaAttemptsMigration (ns: string, flavor: DBFlavor): [string, string] {
     const types = dbTypes[flavor]
     return [
       'account_db_owo_add_tfa_attempts',
       `
       ALTER TABLE ${ns}.account
       ADD COLUMN IF NOT EXISTS tfa_attempts ${types.int4} NOT NULL DEFAULT 0;
       `
     ]
   }
   ```
3. `collections/postgres/postgres.ts`: fields are converted between `camelCase` and `snake_case`; timestamps and other special columns are listed there.
4. `collections/mongo.ts`: the same behavior for MongoDB.
5. `postgres.test.ts` checks the SQL with a fake client. `postgres-real.test.ts` needs databases.

These migrations run when the account service starts, without a version change.

## 19. Service endpoint

Real example with checks, step by step: `services/export/pod-export/src/server.ts`, `services/datalake/pod-datalake/src/middleware.ts`.

```ts
app.post('/my-action', (req, res, next) => {
  void (async () => {
    const token = extractToken(req.headers)                       // signature only
    if (token === undefined || isTokenExpired(token)) throw new ApiError(401)
    const { documentId } = req.body
    if (typeof documentId !== 'string') throw new ApiError(400)

    // Act with the user's own token, so the transactor applies the user's rights
    const rawToken = readToken(req.headers) as string
    const endpoint = await getTransactorEndpoint(rawToken)
    const client = await createClient(endpoint, rawToken)
    try {
      res.json(await doWork(ctx, client, documentId))
    } finally {
      await client.close()
    }
  })().catch(next)                                                 // errors must reach the handler
})
```

1. Setting in `src/config.ts`; the service fails at start when a required one is missing.
2. A system token (`generateToken(systemAccountUuid, workspace, { service: 'my-service' })`) has all rights. Use it only for work that the user may trigger but not do, and check the user first.
3. The browser needs the address: recipe 20. Call it with `Authorization: 'Bearer ' + getMetadata(presentation.metadata.Token)`.
4. CORS: name the headers you need, as the existing servers do.
5. `rush bundle --to <package>`, then the image.

A **new service** also needs: package in `rush.json`, `Dockerfile`, `bundle` and `docker:build` scripts (copy `services/worker`), an entry in `common/scripts/docker.sh` and in the Compose files. Check first whether a trigger with a queue topic is enough.

Work that can wait goes through the queue instead: add a topic to `QueueTopic`, send from a trigger (`OnInboxNotificationCreate` in `server-plugins/notification-resources/src/push.ts`), consume in the service (`server/account-service/src/unread.ts`).

## 20. Setting that reaches the browser

Real example, `GIPHY_API_KEY`:

1. `server/front/src/starter.ts`: `const giphyApiKey = process.env.GIPHY_API_KEY`, passed to the config object. Required ones log an error and exit; optional ones do not.
2. `server/front/src/index.ts`: the type of the config and `GIPHY_API_KEY: config.giphyApiKey` in the `/config.json` answer.
3. `plugins/gif/src/plugin.ts`: `metadata: { GiphyApiKey: '' as Metadata<string> }`.
4. `dev/prod/src/platform.ts`: `GIPHY_API_KEY?: string` in `Config`, and `setMetadata(gifPlugin.metadata.GiphyApiKey, config.GIPHY_API_KEY ?? '')`.
5. The same in `desktop/src/ui/types.ts` and `desktop/src/ui/platform.ts`.
6. For the dev server: `dev/prod/public/config*.json`.
7. `environment` of `front` in the Compose files, and the README when users should know it.
8. Use: `getMetadata(gifPlugin.metadata.GiphyApiKey)`. Handle "not set".

`/config.json` is public. Never put a secret there.

For a whole feature that an operator may switch off, use `DISABLED_FEATURES` (`docs/disableFeatures.md`) and `isDisabled('name')` instead of a new variable.

## 21. New plugin

Packages, all of them optional except the first and `models`:

| Package | Copy the configuration files from |
| --- | --- |
| `plugins/bookmark` | `plugins/inventory` |
| `plugins/bookmark-assets` | `plugins/inventory-assets` |
| `plugins/bookmark-resources` | `plugins/gif-resources`. Not `inventory-resources`: it has no `test` script |
| `models/bookmark` | `models/inventory` |
| `server-plugins/bookmark` | `server-plugins/inventory` |
| `server-plugins/bookmark-resources` | `server-plugins/inventory-resources` |
| `models/server-bookmark` | `models/server-inventory` |

1. Copy everything except `src`, `lang` and `assets`: `package.json`, `tsconfig.json`, `jest.config.js`, `eslint.config.mjs`, `config/rig.json`, `.npmignore`, and for UI also `svelte.config.js`, `postcss.config.js`, `.prettierrc`, `test/svelte-transformer.cjs`.
2. In each `package.json`: name, and only the dependencies you import. Take the version ranges from another package that uses the same dependency, then `rush check`. The range can be lower than the dependency's own version.
3. `rush.json`: one entry per package in `projects`:

   ```json
   {
     "packageName": "@hcengineering/bookmark",
     "projectFolder": "plugins/bookmark",
     "shouldPublish": false
   },
   ```
   Edit it as text. It has comments that a JSON tool would remove.
4. Dependencies of the packages that load the plugin:

   | In | Add |
   | --- | --- |
   | `models/all/package.json` | `model-bookmark`, `model-server-bookmark` |
   | `server/server-pipeline/package.json` | `server-bookmark`, `server-bookmark-resources` |
   | `dev/prod/package.json`, `desktop/package.json` | `bookmark`, `bookmark-assets`, `bookmark-resources` |
5. `rush update`.
6. `plugins/bookmark-assets/src/lang.ts`, and `./lang` in the `exports` of its `package.json` (the copy has it):

```ts
import type { Loader } from '@hcengineering/platform'

export const loadLang: Loader = async (lang) => await import(`../lang/${lang}.json`)
```

7. Register it. Our own plugins use the extension files:

`models/all/src/extra.ts`

```ts
import { type Data, type PluginConfiguration } from '@hcengineering/core'
import { type Builder, type MigrateOperation } from '@hcengineering/model'
import { bookmarkId, bookmarkOperation, createModel as bookmarkModel } from '@hcengineering/model-bookmark'
import { createModel as serverBookmarkModel, serverBookmarkId } from '@hcengineering/model-server-bookmark'
import { type Plugin } from '@hcengineering/platform'

export interface ConfigurablePlugin extends Omit<Data<PluginConfiguration>, 'pluginId' | 'transactions'> {}

export type BuilderConfig =
  | [(b: Builder) => void, Plugin]
  | [(b: Builder) => void, Plugin, ConfigurablePlugin | undefined]

export const extraModelBuilders: BuilderConfig[] = [
  [bookmarkModel, bookmarkId],
  [serverBookmarkModel, serverBookmarkId]
]
export const extraMigrateOperations: [string, MigrateOperation][] = [[bookmarkId, bookmarkOperation]]
```

`server/server-pipeline/src/extra.ts`

```ts
import { addLocation } from '@hcengineering/platform'
import { serverBookmarkId } from '@hcengineering/server-bookmark'

export function registerExtraServerPlugins (): void {
  addLocation(serverBookmarkId, () => import('@hcengineering/server-bookmark-resources'))
}

export function registerExtraServerStringLoaders (): void {
  // Register external server string loaders here.
}
```

`dev/prod/src/extra.ts`, and the same in `desktop/src/ui/extra.ts` with the function `configureExtraDesktopPlugins`

```ts
import { bookmarkId } from '@hcengineering/bookmark'
import '@hcengineering/bookmark-assets'
import * as BookmarkLang from '@hcengineering/bookmark-assets/lang'
import { addLocation, addStringsLoader } from '@hcengineering/platform'

export function configureExtraWebPlugins (): void {
  addStringsLoader(bookmarkId, BookmarkLang.loadLang)
  addLocation(bookmarkId, async () => await import(/* webpackChunkName: "bookmark" */ '@hcengineering/bookmark-resources'))
}
```

8. The model's ids, `models/bookmark/src/plugin.ts`. It imports `src/plugin` of the resources, never their index, so that no Svelte code gets into the model:

```ts
import { bookmarkId } from '@hcengineering/bookmark'
import bookmark from '@hcengineering/bookmark-resources/src/plugin'
import type { Ref } from '@hcengineering/core'
import type { NotificationGroup, NotificationType } from '@hcengineering/notification'
import { type IntlString, mergeIds } from '@hcengineering/platform'
import type { AnyComponent } from '@hcengineering/ui/src/types'
import type { Action, ActionCategory, ViewAction, Viewlet } from '@hcengineering/view'

export default mergeIds(bookmarkId, bookmark, {
  string: {
    Pinned: '' as IntlString,
    Pin: '' as IntlString,
    Rating: '' as IntlString
  },
  component: {
    BookmarkPresenter: '' as AnyComponent,
    BookmarkSettings: '' as AnyComponent
  },
  action: {
    TogglePinned: '' as Ref<Action>
  },
  actionImpl: {
    TogglePinned: '' as ViewAction
  },
  category: {
    Bookmark: '' as Ref<ActionCategory>
  },
  viewlet: {
    TableBookmark: '' as Ref<Viewlet>
  },
  ids: {
    NotificationGroup: '' as Ref<NotificationGroup>,
    CreatedNotification: '' as Ref<NotificationType>
  }
})
```

9. Check in this order:

   ```bash
   rush check
   rush validate --to @hcengineering/prod --to desktop --to @hcengineering/pod-server
   cd plugins/bookmark-assets && rushx test          # likewise in the other new packages
   cd plugins/bookmark-resources && rushx svelte-check
   cd models/all && rushx test
   rush bundle --to @hcengineering/pod-server        # then look for your class in pods/server/bundle/model.json
   ```

Nothing reports a missing registration, apart from the server side. If the plugin does not appear, compare with this list.

| Missing | What you see |
| --- | --- |
| Entry in `models/all` | No application, no error |
| `addStringsLoader` | Labels show their ids |
| `import '...-assets'` | Icons missing |
| `addLocation` in the web app | Empty places where components should be; `NoLocationForPlugin` in the console |
| `addLocation` on the server | Triggers and validators do not run; `NoLocationForPlugin` in the transactor log |
| Desktop file | Works in the browser, missing in the desktop app |

`docs/guides/adding-external-plugin.md` describes the same mechanism.

## 22. Desktop app

- Every change to the plugin list, `Config` or metadata: also in `desktop/src/ui`.
- Something from Node (files, windows, system): a handler in `desktop/src/main/start.ts`, a method in `desktop/src/ui/preload.ts` and in the types of `desktop/src/ui/types.ts`, used through `ipcMainExposed()`. Never enable Node in the page.
- Links that open a new window, downloads, clipboard, notifications and screen sharing behave differently. Look at `desktop/src/ui/index.ts` and `notifications.ts` when you touch them.
- Checks: `rush validate --to desktop` and `rushx test` in `desktop`. Building an installer is a separate step (`desktop-package`).
