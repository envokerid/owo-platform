# Instructions for coding agents

Collaboration platform: issues, documents, chat, HR, recruiting, calendar, video meetings. TypeScript and Svelte 4 in a Rush monorepo with pnpm, on Node 24 (`.nvmrc`; `rush.json` accepts 22 to 24). This repository is a fork that regularly merges its upstream, Platform-Collective/platform. Package names start with `@hcengineering/`.

## 1. Rules that matter most

1. **All data changes are transactions.** Browser code uses `getClient()`, server code uses `control.txFactory` or a `TxOperations` client. Never write to the database from a feature.
2. **`rush build` does not find type errors.** Run `rush validate` for `.ts` files and `rushx svelte-check` for `.svelte` files.
3. **A failed `getClient()` write does not throw.** It shows a status and returns. Use `getClientWithTxErrors()` when the code must react to the failure.
4. **Hiding a button is not a permission check.** Every class needs its own server-side rules for who may create, change and remove its documents, tested with a user who should be refused.
5. **A trigger cannot reject a change.** Its errors are only logged. Use a validator to reject.
6. **Every visible text is an `IntlString`** with a translation in all 14 language files. Translate new texts into all 14 languages yourself; do not leave English copies.
7. **Declare each resource id once.** `'' as Ref<...>`, `IntlString`, `AnyComponent` and `Resource` ids live in exactly one `plugin()` or `mergeIds()` call.
8. **Do not run the formatter** (`rushx format`, `rush format`, `rush fast-format`) and do not change `common/scripts/version.txt` without asking.
9. **Use git only to read** unless the user explicitly asks for a commit, push, reset, revert or branch switch (section 12).
10. **Keep changes to upstream files small.** Our own features go into new packages (section 11).

Respond to the user in English. Write code comments in English.

### Read these guides when the task needs them

| Before you | Read |
| --- | --- |
| Add a class, field, view, action, page, trigger, migration, account method, endpoint, setting or plugin | `docs/agents/recipes.md`: complete steps with code that was compiled and tested |
| Change login, storage, search, notifications, the editor, the queue or a service, or need to know what talks to what | `docs/agents/architecture.md` |
| Write or change a Svelte component, dialog, style or store | `docs/agents/ui.md` |
| Write a trigger, validator, middleware, service or permission check | `docs/agents/server.md` |
| Write tests, or a check fails and you do not know why | `docs/agents/testing.md` |
| Run the app | `.agents/skills/dev-environment/SKILL.md`. Never start `dev/docker-compose.yaml` directly on a server: it opens every port, including the database without a password |

## 2. Commands

Run Rush from the repository root. If `rush` is not installed, use `node common/scripts/install-run-rush.js` instead, and `node <root>/common/scripts/install-run-rushx.js` for `rushx`.

```bash
rush install                            # after a clone, a pull or a branch change
rush update                             # after changing any package.json or rush.json
rush validate --to @hcengineering/X     # build X and its dependencies, then check types
rush validate --from @hcengineering/X   # the same, plus every package that uses X
rush check                              # one version per dependency across all packages
cd <package> && rushx test              # Jest tests of one package
cd <package> && rushx test -- <name>    # only test files matching <name>
cd <package> && rushx svelte-check      # types inside .svelte files
```

- Only one Rush command can run per checkout. A second one stops with "Another Rush command is already running".
- `foundations/*` contain their own, older `rush.json`. Rush started inside them sees only that folder.
- `build` transpiles `.ts` to `lib/` with esbuild and does nothing for `-resources` packages. `validate` checks types with `tsrs` and writes `types/`. Editor diagnostics are welcome, but `validate` and `svelte-check` decide.
- Tests and type checks read `lib/` and `types/` of other packages. After editing a dependency, run `validate --to` before testing.
- Do not run `rush apply-templates`: `templates/` holds outdated versions.

## 3. What proves a change

| Changed | Run |
| --- | --- |
| Any `.ts` | `rush validate --to` the package; `--from` if others import it; `rushx test` |
| A `.svelte` file | also `rushx svelte-check` in that package |
| Texts or icons | `rushx test` in the `-assets` package |
| `models/*` | `validate --to @hcengineering/model-all`, then `rushx test` in the model package and in `models/all` |
| `package.json` or `rush.json` | `rush update`, `rush check` |
| Trigger, validator, middleware | a unit test that calls it with real transactions |
| Service | its tests, then its bundle: `rush bundle --to <package>` |
| Something visible | look at it in the running app (dev-environment skill) |

Bug fixes and new logic get a test in `src/__tests__/`. Tests that need a database fail with `ECONNREFUSED` when none runs, for example in `server/account`. Say so; do not change them.

At the end, report what you ran, what you could not run, and which packages the user should format with `rushx format`, one at a time. Do not count on CI to find the rest.

## 4. Architecture

```mermaid
graph LR
  subgraph Clients
    Web[Web app<br/>dev/prod]
    Desk[Desktop app<br/>desktop]
  end
  Web & Desk -->|config.json, files of the app| Front[front]
  Web & Desk -->|login, workspaces| Account[account]
  Web & Desk <-->|transactions, queries, live updates| Tx[transactor<br/>pods/server]
  Web & Desk <-->|document editing, Yjs| Collab[collaborator]
  Web & Desk -->|files| Lake[datalake]
  Account --> DB[(CockroachDB or<br/>PostgreSQL)]
  Tx --> DB
  Tx --> Fulltext[fulltext] --> Elastic[(Elasticsearch)]
  Tx --> Queue[[Redpanda / Kafka]]
  Queue --> Fulltext & Workers[process, worker, love,<br/>gmail, telegram-bot, ...]
  Workers -->|as a normal client| Tx
  Workspace[workspace<br/>creates and upgrades] --> DB
  Collab -->|saved content| Lake --> S3[(MinIO / S3)]
  Collab --> Tx
```

The transactor holds one pipeline per open workspace. The **model** (classes, views, actions, triggers) is data too: it is built from `models/*` into `model.json` inside the transactor image, and each browser loads it at connect.

### Where code goes, and what it may import

| Folder | Content | May import |
| --- | --- | --- |
| `foundations/core/packages` | Types, transactions, `Hierarchy`, client, live queries, account client | only itself |
| `foundations/server/packages` | Middleware, sessions, database, storage and queue adapters | `foundations/core` |
| `foundations/communication` | Messages of card-based chat | `foundations/core` |
| `packages` | `ui` (components), `presentation` (client access, dialogs), `theme`, `kanban`, `gantt` | core, plugin ids |
| `plugins/X` | Interfaces and ids of feature X, small pure helpers | core, `ui` types, other `plugins/Y` |
| `plugins/X-assets` | `lang/*.json`, `assets/icons.svg` | `plugins/X` |
| `plugins/X-resources` | Svelte components and browser logic | everything above, other `-resources` |
| `models/X` | Database classes, views, actions, settings entries, migrations | `plugins/*`, other `models/Y`, only `src/plugin` of `-resources` |
| `server-plugins/X` | Ids of triggers and server functions | `plugins/*`, `server-core` |
| `server-plugins/X-resources` | Trigger and validator code | the above, other server resources |
| `models/server-X` | Registers triggers, validators, search presenters | `plugins/*`, `server-plugins/*` |
| `server`, `pods` | Server libraries, and the core services that start them | server side only |
| `services` | Optional services | server side, plugin ids |
| `dev/prod`, `desktop` | Web and desktop apps; both list all plugins | everything for the browser |

`plugins/X` must never import a `-resources` package: resources load on demand, and the import would pull them into every bundle and into the server.

### Services

- **Needed:** `front`, `account`, `transactor` (`pods/server`), `workspace` (creates and upgrades workspaces, runs migrations), `collaborator`, `datalake`.
- **Part of the development setup, optional:** `fulltext` and `rekoni` (search), `process` and `worker` (automation, timers), `events-processor`, `rating`, `stream`, `media`, `preview`, `link-preview`, `print`, `sign`, `export`, `backup`, `stats`, `analytics-collector`, `hulylake`.
- **Only when configured:** `love` (meetings), `ai-bot`, `translate`, `github`, `gmail`, `telegram`, `calendar`, `mail`, `notification` (web push), `billing`, `payment`.

A new feature must work, or hide itself, when an optional service is missing. Ports, inputs and code of each are in `architecture.md`.

## 5. Core concepts

**Doc.** Every stored object: `_id`, `_class`, `space`, `modifiedOn`, `modifiedBy`, `createdBy?`, `createdOn?`. `modifiedBy` is a `PersonId` (a social id), not an account; `Account.uuid` is an `AccountUuid`. Do not mix them.

**Ref and Class.** `Ref<T>` is a string id with a type. A class is a document as well, with the id `plugin:class:Name`. `Hierarchy` answers questions about classes:

```ts
const h = client.getHierarchy()
h.isDerived(doc._class, task.class.Task)            // true for Issue, Lead, Applicant
h.classHierarchyMixin(_class, view.mixin.ObjectPresenter) // nearest setting, looking up the ancestors
h.as(person, recruit.mixin.Candidate).title         // read mixin fields
```

**Space.** Who can see what. Every document lives in a space; private spaces are visible to `members` only. A tracker project, a chat channel and a drive are spaces. Data for the whole workspace goes to `core.space.Workspace`.

**Domain.** The database table of a class, for example `DOMAIN_TASK = 'task'`. Subclasses inherit it and must not name their own. Ids are unique within a domain only.

**AttachedDoc and collections.** A child document with `attachedTo`, `attachedToClass` and `collection`. The parent has a counter field declared with `Collection(...)`, which the server updates. Removing the parent removes the children.

**Mixin.** Extra fields on an existing document, stored under the mixin id: a `Person` becomes a `Candidate`. Mixins on classes are also how features are configured, for example `view.mixin.ObjectPresenter`.

**Transactions.** `TxCreateDoc`, `TxUpdateDoc`, `TxRemoveDoc` and `TxMixin` all extend `TxCUD`. `TxApplyIf` bundles several and can require conditions. `TxOperations` creates them:

```ts
await client.createDoc(gif.class.WorkspaceGif, core.space.Workspace, data)
await client.addCollection(chunter.class.ChatMessage, issue.space, issue._id, issue._class, 'comments', { message })
await client.update(issue, { priority: IssuePriority.High })             // picks the right transaction
await client.update(project, { $inc: { sequence: 1 } })                  // $push, $pull, $unset also work
await client.createMixin(id, contact.class.Person, contact.space.Contacts, recruit.mixin.Candidate, data)

const ops = client.apply('scope-id').notMatch(tracker.class.TimeSpendReport, { _id: reportId })
await ops.addCollection(/* ... */)
const { result } = await ops.commit()  // false: a condition did not hold, nothing was written
```

`createDoc` throws for classes that extend `AttachedDoc`; use `addCollection`.

**Queries.** `findAll(_class, query, options)` includes subclasses. Operators: `$in`, `$nin`, `$ne`, `$gt`, `$lt`, `$exists`, `$like`, `$search`. Options: `limit`, `sort`, `lookup`, `projection`, `total`.

**Resources.** Code is referenced by string id and loaded on demand. `plugin(id, {...})` turns `component: { SettingsGifTable: '' as AnyComponent }` into the id `gif:component:SettingsGifTable`. The `-resources` package returns the code from its default export, `addLocation(gifId, () => import(...))` says where it is, `getResource(id)` or `<Component is={id} />` loads it.

**Builder.** `createModel(builder)` in `models/X/src/index.ts` registers classes with `builder.createModel(TGif)`, creates model documents with `builder.createDoc(view.class.Viewlet, core.space.Model, {...}, id)` and configures classes with `builder.mixin(class, core.class.Class, mixin, {...})`. `builder.hierarchy` knows only what was registered before.

## 6. Life of a change

A user presses "Create" in a dialog:

1. `Card` (`packages/presentation`) calls `okAction`, which calls `client.createDoc(...)`. `TxOperations` builds a `TxCreateDoc`.
2. `UIClient.tx` (`packages/presentation/src/utils.ts`) passes it through the presentation pipeline to `Connection` (`foundations/core/packages/client-resources/src/connection.ts`), which sends it over the WebSocket.
3. `SessionManager.handleRequest` (`foundations/server/packages/server/src/sessionManager.ts`) checks the rate limit and calls `ClientSession.tx`.
4. The transaction runs through the middleware list in `server/server-pipeline/src/pipeline.ts`: normalize, identity, space and guest permissions, validators, unpack `TxApplyIf`, store the transaction, triggers, write the document.
5. Triggers return more transactions, which re-enter the pipeline as derived ones. Triggers with `isAsync` run after the answer to the client.
6. `BroadcastMiddleware` sends the result to every session that may see it; `QueueMiddleware` sends it to the queue topic `tx`.
7. In each browser, `setClient` hands incoming transactions to `LiveQuery`, which updates the results and calls the callbacks of `createQuery()`. The author's own screen updates the same way.
8. `fulltext` and other services read the queue and update the search index, send mail and so on.

`architecture.md` has the same detail for login, files, search, notifications and the editor.

## 7. Common changes in short

Full code for each is in `recipes.md`.

| Change | Files, in order |
| --- | --- |
| **Text** | id in `plugins/X/src` (shared), `X-resources/src/plugin.ts` (UI only) or `models/X/src/plugin.ts` (model only); key in all 14 `X-assets/lang/*.json` |
| **Field** | interface in `plugins/X/src`; `@Prop` in `models/X/src`; make it optional or write a migration |
| **Class** | the same, plus the class id, `@Model` and `@UX`, `builder.createModel(...)`, a presenter, and a decision about guests |
| **Collection** | child extends `AttachedDoc`; parent gets `@Prop(Collection(child), label) items?: number` |
| **Mixin** | id under `mixin`; `@Mixin(id, base)` class extending the base's `T` class |
| **Table or list** | `Viewlet` document with `descriptor: view.viewlet.Table` or `.List`, and `config` columns |
| **Menu action** | function under `actionImpl` in `-resources`; `createAction(builder, {...})` in the model |
| **Dialog** | component with `Card`; open with `showPopup(Component, props, element, onClose)` |
| **Settings page** | component; `WorkspaceSettingCategory` or `SettingsCategory` with `role` and an unused `order` |
| **Notification** | `ClassCollaborators`, `NotificationGroup`, `generateClassNotificationTypes` or a `NotificationType` |
| **Trigger** | id in `server-plugins/X`; code in `X-resources`; `serverCore.class.Trigger` in `models/server-X` |
| **Rule** | the same with `serverCore.class.TxValidator` (`docs/tx-validators.md`) |
| **Migration** | entry with a new `state` in `models/X/src/migration.ts`, and a test |
| **Account method** | `server/account/src/operations.ts` (type, function, `getMethods`); `foundations/core/packages/account-client/src/client.ts` |
| **Account table** | function at the end of `server/account/src/collections/postgres/migrations.ts` and in `getMigrations`; `types.ts` |
| **Setting for the browser** | `server/front/src/starter.ts` and `index.ts`; `Config` type and `setMetadata` in `dev/prod/src/platform.ts` and `desktop/src/ui` (`types.ts`, `platform.ts`); Compose files |
| **Plugin** | packages, `rush.json`, dependencies of the consumers, four `extra.ts` files |

### The layers in code

A small class with a server rule, shortened from the example plugin in `recipes.md`:

```ts
// plugins/bookmark/src/index.ts: what everyone may know
export interface Bookmark extends Doc { title: string, url: string, pinned?: boolean }
export default plugin(bookmarkId, {
  class: { Bookmark: '' as Ref<Class<Bookmark>> },
  string: { Bookmark: '' as IntlString, Url: '' as IntlString }
})

// models/bookmark/src/index.ts: how it is stored and shown
@Model(bookmark.class.Bookmark, core.class.Doc, DOMAIN_BOOKMARK)
@UX(bookmark.string.Bookmark, bookmark.icon.Bookmark)
export class TBookmark extends TDoc implements Bookmark {
  @Prop(TypeString(), bookmark.string.Title)
  @Index(IndexKind.FullText)
  title!: string
}
export function createModel (builder: Builder): void {
  builder.createModel(TBookmark)
  builder.mixin(bookmark.class.Bookmark, core.class.Class, view.mixin.ObjectPresenter, {
    presenter: bookmark.component.BookmarkPresenter
  })
}

// models/server-bookmark/src/index.ts: which rule applies
builder.createDoc(serverCore.class.TxValidator, core.space.Model, {
  validator: serverBookmark.validator.ValidateBookmark,
  objectClass: bookmark.class.Bookmark
})

// server-plugins/bookmark-resources/src/index.ts: the rule
export async function ValidateBookmark (txes: TxCUD<Doc>[], control: TxValidatorControl): Promise<void> {
  // throw new PlatformError(new Status(Severity.ERROR, platform.status.BadRequest, {})) to refuse
}

// plugins/bookmark-resources: a component calls getClientWithTxErrors().createDoc(bookmark.class.Bookmark, ...)
```

**Which version a change needs.** New classes, fields and views reach existing workspaces with a new transactor image. Migrations run only when `common/scripts/version.txt` is higher than the workspace's version. Say in your report when a change contains a migration, and ask before raising the version.

## 8. Conventions

**TypeScript.** Strict types, interfaces over type aliases, no `any` without a reason. No semicolons, single quotes, 120 columns, no trailing commas. Compare explicitly in `.ts` files; the linter no longer enforces it, but the code does it almost everywhere.

```ts
// Good
if (doc === undefined) return
const title = issue.title !== '' ? issue.title : fallback
// Bad
if (!doc) return
const title = issue.title || fallback
```

**Spacing before parentheses** differs by file type, because the formatter does: `function load (id: string)` in `.ts`, `function load(id: string)` in `.svelte`.

**File names.** `PascalCase.svelte` for components. For `.ts`, follow the package; use `kebab-case` when it has no pattern. Classes in models are `TName` for the interface `Name`. Constants are `UPPER_SNAKE_CASE`.

**Errors and logs.**

```ts
// Good
throw new PlatformError(new Status(Severity.ERROR, platform.status.Forbidden, {}))
ctx.error('failed to send', { workspace, err })
// Bad: the client gets a generic message, and the log leaks a secret
throw new Error('no access')
console.log('request', req.headers)
```

In the browser, report unexpected errors with `Analytics.handleError(err)` and show them with `setPlatformStatus(unknownError(err))`. Leave no `console.log` in finished code.

**Svelte.** Order: script, markup, style. Put logic into `.ts` files next to the component, so it can be tested. Use `createQuery()` for data that can change, `getClient().findOne` for a single look.

```svelte
<script lang="ts">
  const query = createQuery()           // top level: released when the component is destroyed
  $: query.query(tracker.class.Issue, { space }, (res) => { issues = res }, { limit: 200 })
</script>
<Label label={tracker.string.Issues} />
```

Not: `createQuery()` inside a function or callback, a fixed text in the markup, a hex color, or a hand-made button. Colors come from theme variables such as `var(--theme-content-color)`; components from `@hcengineering/ui`. See `ui.md`.

**Performance.** Always give `limit` when a query can match many documents. Load related documents with `lookup` or one `$in` query, not one query per row. Use `projection` for large documents. Group writes with `client.apply()`.

**License.** New files start with `// SPDX-License-Identifier: EPL-2.0` (`<!-- SPDX-License-Identifier: EPL-2.0 -->` in Svelte). Keep existing notices. Add no copyright line unless ownership is confirmed. Do not copy the header of a neighbouring file: some carry another license.

**Debugging.** Find the cause before changing code. Use temporary structured logs when reading is not enough, and remove them. If only a workaround is possible, describe the options and let the user choose.

## 9. Security

- **Roles**, weakest first: `ReadOnlyGuest`, `DocGuest`, `Guest`, `User`, `Maintainer`, `Owner`, `Admin`. Compare with `hasAccountRole(account, AccountRole.Maintainer)`, never with `===`.
- **Shared building blocks:** `IdentityMiddleware` (the author is the sender), `SpaceSecurityMiddleware` and `SpacePermissionsMiddleware` (spaces), `GuestPermissionsMiddleware` with `core.mixin.TxAccessLevel` or a `ClassPermission` (guests), `ConfigurationMiddleware` (the `_configuration` domain is for owners).
- **Rules for each class:** Every class needs its own server-side rules for who may create, change and remove its documents. Test them with a user who should be refused. Validate values and business rules there too.
- **Triggers and validators see everything.** `control.findAll` and `findAllUnfiltered` ignore the caller's read rights. Never return their results to a client.
- **Tokens.** `decodeToken()` checks the signature, not the expiry. Call `isTokenExpired(token)` as well. Take account and workspace from the token, never from the request.
- **Secrets** come from the environment through `requireTokenSecret()`. Never log tokens, passwords or message content. Everything in the front's `config.json` is public.
- **Account parameters** come from the network: check their type with `assertString()`, so nobody can pass a query operator instead of an id.
- Give untrusted HTML to the existing viewers in `presentation`; the linter forbids `{@html}`.

## 10. Pitfalls

| Symptom | Cause and fix |
| --- | --- |
| Label shows `gif:string:Gifs` | Key missing in the language file, wrong root key (must be `"string"`), or no `addStringsLoader` |
| `'identify' overwrites 'X'` at start | The id is declared twice |
| `class not found: x:class:Y` | Class not in `builder.createModel`, or the model not in `models/all` |
| `NoLocationForPlugin` | `addLocation` missing. On the server the trigger or validator then does not work, and only the log says so |
| `ResourceNotFound` | The default export of `-resources` does not return that name |
| Feature simply absent, no error | A registration is missing, or the plugin is off in the workspace's module settings |
| `Invalid Id: Something` | A plain text was used as `IntlString`. Use an id or `getEmbeddedLabel()` |
| Action or query works for you, not for guests | No `TxAccessLevel` for the class |
| Error handler after `client.createDoc` never runs | `getClient()` does not throw (rule 3) |
| `ops.commit() failed` in the console | A `match` condition did not hold. Check `result` |
| Table has no sort or grouping menu | The viewlet has no `viewOptions` |
| `Cannot find module '@hcengineering/...'` | Run `rush validate --to` the package |
| Test passes alone, old code runs | `lib/` of a dependency is stale |
| Jest prints its result and never ends | A middleware timer is open. Call `close()` |
| `null` treated as found | `AccountDB.findOne` returns `null`, `client.findOne` returns `undefined` |

`testing.md` has more, with the commits that fixed them.

## 11. Staying close to upstream

- Put our own features into new packages and register them in the four extension files: `models/all/src/extra.ts`, `server/server-pipeline/src/extra.ts`, `dev/prod/src/extra.ts`, `desktop/src/ui/extra.ts`. Leave the long lists beside them alone.
- When an upstream file must change, change few lines. No renames, moves, reordering or clean-up on the side. Mark a longer block with a comment that says it is ours.
- Name our database migrations so that upstream cannot choose the same key. Example: `account_db_owo_add_tfa_attempts` has no version number. Do the same for a `state` added to an upstream plugin's migration.
- Keep fixes that upstream could use free of fork details, in their own commit.
- Many conflicts come from `common/config/rush/pnpm-lock.yaml`, `package.json` files of `desktop` and `dev/prod`, and `plugin.ts` files. Never merge the lockfile by hand: take one side, run `rush update`, then `rush check` and `rush validate`.
- After a merge, also run the tests of our own packages: upstream may have renamed something they use.
- Leave `.github/copilot-instructions.md` as upstream has it. When a merge changes it, carry useful changes into this file.

## 12. Git

By default, use git only for `status`, `diff` and `log`. When the user asks for a commit:

- The author is the user who asked for the work, not the agent. If git is set up with the agent's identity, pass `--author="Name <email>"`; if you do not know the name or email, ask.
- Credit the agent with a `Co-Authored-By:` trailer. Add `Signed-off-by:` only when the user asks.
- Subject: `fix(tracker): what changes for the user`.

For changelogs, leave out commits whose subject contains `Merge remote-tracking`, and remove `Signed-off-by:` lines.

## 13. Map

| Looking for | Place |
| --- | --- |
| `Doc`, `Tx`, `Hierarchy`, `TxOperations`, roles | `foundations/core/packages/core/src` (`classes.ts`, `tx.ts`, `hierarchy.ts`, `operations.ts`) |
| `plugin()`, `getResource`, `translate`, `PlatformError` | `foundations/core/packages/platform/src` |
| `@Model`, `@Prop`, `Builder`, migration helpers | `foundations/core/packages/model/src` (`dsl.ts`, `migration.ts`) |
| Live queries | `foundations/core/packages/query/src/index.ts` |
| Middleware, one file each | `foundations/server/packages/middleware/src` |
| Middleware order, server plugin list | `server/server-pipeline/src` (`pipeline.ts`, `serverPlugins.ts`) |
| Account and workspace logic | `server/account/src`, `server/workspace-service/src` |
| Shared UI and dialogs | `packages/ui/src/components`, `packages/presentation/src/components` |
| Colors, spacing, global classes | `packages/theme/styles` |
| Tables, lists, filters, menus | `plugins/view-resources/src`, ids in `plugins/view/src` |
| App frame, navigation, connecting | `plugins/workbench-resources/src` (`connect.ts`) |
| Smallest complete feature to learn from | `plugins/inventory*`, `models/inventory` |
| Modern feature with tests, settings and server rule | `plugins/gif*`, `models/gif`, `server-plugins/gif` |

| Feature | Packages | Start reading at |
| --- | --- | --- |
| Issues | `tracker`, on top of `task` | `plugins/tracker/src/index.ts`, `models/tracker/src/types.ts` |
| People, accounts in the UI | `contact` | `plugins/contact/src/index.ts`, `plugins/contact-resources/src/utils.ts` |
| Classic chat and comments | `chunter`, `activity` | `models/chunter/src`, `plugins/activity-resources/src` |
| Card-based chat | `card`, `communication`, `chat` | `foundations/communication/packages`, `plugins/communication-resources/src` |
| Documents and editor | `document`, `text-editor` | `plugins/text-editor-resources/src`, `server/collaborator/src` |
| Notifications, inbox | `notification`, `inbox`, `activity` | `server-plugins/notification-resources/src/index.ts` |
| Calendar, planner | `calendar`, `time` | `plugins/time-resources/src`, `server-plugins/time-resources/src/index.ts` |
| Meetings | `love` | `plugins/love-resources/src`, `services/love/src/main.ts` |
| Recruiting, leads, HR | `recruit`, `lead`, `hr` | `models/recruit/src/types.ts`, `models/lead/src` |
| Files | `drive`, `attachment`, `uploader` | `packages/presentation/src/file.ts`, `services/datalake` |
| Automation | `process` | `models/process/src`, `services/process/src/main.ts` |
| Settings | `setting` | `models/setting/src/index.ts`, `plugins/setting-resources/src/components` |
| AI assistant | `ai-bot`, `ai-assistant` | `services/ai-bot/pod-ai-bot/src` |
| GitHub | all packages in `services/github` | `services/github/pod-github/src` |
