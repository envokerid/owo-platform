<!-- SPDX-License-Identifier: EPL-2.0 -->

# Testing and troubleshooting

## What each check finds

| Check | Finds | Does not find | Time |
| --- | --- | --- | --- |
| `rush build` | syntax errors in `.ts` | type errors; anything in `-resources` | seconds |
| `rush validate --to X` | type errors in `.ts` of X and its dependencies | errors in `.svelte` | 5 to 60 s |
| `rush validate --from X` | the same in everything that uses X | errors in `.svelte` | about 1 min |
| `rushx svelte-check` | type errors in `.svelte` | wrong ids of components, missing registrations | 15 to 45 s per package |
| `rushx test` | what the tests cover | | seconds |
| `rush check` | different versions of one dependency | | seconds |
| `rush bundle --to @hcengineering/pod-server` | model that cannot be built, imports missing for the server | | about 1 min |
| `rush package --to @hcengineering/prod` | imports missing for the browser | needs much memory | minutes |
| UI tests (`tests/sanity`) | whole flows in a browser | needs a running stack | long |

**CI upstream** (`.github/workflows/main.yml`) runs `check`, `build`, `bundle`, `validate`, `svelte-check`, the formatter on changed packages followed by a check for differences, unit tests with databases, and UI tests on three databases. Do not assume that it ran for a change in this fork.

`scripts/verify-changed.sh` runs `validate` and `test` for every package with uncommitted changes. It tests the dependencies as well, so it is slower than the single commands.

## Running tests

```bash
cd plugins/tracker-resources
rushx test                      # all tests of the package
rushx test -- issue-timer       # files with this name
rushx test -- -t "keeps a given title"
```

Tests import other packages from `lib/`. Run `rush validate --to <this package>` once before, and again after changing a dependency.

**Tests with a database** need the containers of `tests/prepare-tests.sh`, which first removes everything in the Compose project `sanity`. Do not start it without asking. Affected: `foundations/server/packages/{postgres,mongo,elastic}`, `pods/fulltext`, `services/worker`, parts of `server/account` and others. Without them, these tests fail with `ECONNREFUSED`; the rest of the package still tells you something.

## Where tests are and how they look

`src/__tests__/name.test.ts`, with Jest and `ts-jest`. Describe behavior, not functions: "keeps the dialog open when saving fails".

### Pure logic

The easiest and best: move logic out of the component into a `.ts` file. Example: `plugins/gif-resources/src/__tests__/saveGifSetting.test.ts`.

```ts
function fakeClient (row: Record<string, unknown> | undefined): any {
  return {
    findOne: jest.fn(async () => row),
    createDoc: jest.fn(async () => undefined),
    update: jest.fn(async () => ({}))
  }
}

it('updates only the changed field once the row exists', async () => {
  const row = { _id: gif.ids.GifSettings, enabled: true, autoLoadExternal: false }
  const client = fakeClient(row)
  await saveGifSetting(client, { enabled: false })
  expect(client.update).toHaveBeenCalledWith(row, { enabled: false })
})
```

### Texts

```ts
import { makeLocalesTest } from '@hcengineering/platform'

it('has every key in every language', makeLocalesTest(async (lang) => await import(`../../lang/${lang}.json`)))
```

It compares keys only. `plugins/tracker-assets/src/__tests__/lang-placeholders.test.ts` also compares the placeholders. The second argument of `makeLocalesTest` is a list of languages to skip; do not add to it.

### Model

Build the model and look at the transactions. Examples: `models/all/src/__tests__/settings-order.test.ts`, `models/tracker/src/__tests__/project-viewlets.test.ts`.

```ts
import buildModel from '..'

const txes = buildModel().getTxes()
const pages = txes.filter((tx) => (tx as TxCreateDoc<Doc>).objectClass === setting.class.WorkspaceSettingCategory)
```

### Migration

Call the operation with a small fake client and check three things: it changes what it should, it does nothing the second time, and nothing was logged as an error. The last one matters because `tryMigrate` swallows errors, so a broken migration does not fail a test by itself.

```ts
const client = {
  migrateState: new Map([['bookmark', new Set(done)]]),
  logger: { log: jest.fn(), error: jest.fn() },
  update: jest.fn(async () => {}),
  create: jest.fn(async () => {})
} as unknown as MigrationClient

await bookmarkOperation.migrate(client, 'upgrade')
expect(client.logger.error).not.toHaveBeenCalled()
```

`models/lead/src/__tests__/migration.test.ts` does it for `tryUpgrade`, with an in-memory list of documents.

### Trigger or validator

Real transactions from a `TxFactory`, a fake `control`:

```ts
const factory = new TxFactory('user' as PersonId)
const control = { txFactory: factory, findAll: jest.fn(async () => []) } as unknown as TriggerControl

const tx = factory.createTxCreateDoc(bookmark.class.Bookmark, core.space.Workspace, { title: '', url: 'https://a.b' }, id)
const [result] = await OnBookmarkCreate([tx], control)
expect((result as TxUpdateDoc<Bookmark>).operations).toEqual({ title: 'https://a.b' })
```

- `server-plugins/time-resources/src/__tests__/issue-todo-done.test.ts`: a `control` that answers by class and throws for unexpected ones.
- `server-plugins/tracker-resources/src/__tests__/dependency-shift-pipeline.test.ts`: through the real `TriggersMiddleware`, for the order of sync and async triggers.
- `foundations/server/packages/middleware/src/tests/txValidator.test.ts`: validators through the middleware.

### Middleware

Give it a fake `next` and look at what gets through. `foundations/server/packages/middleware/src/tests/configuration.test.ts` has `makeAccount`, `makeContext` and `makeMiddleware` to copy.

```ts
const next = { tx: jest.fn(async () => ({})) } as unknown as Middleware
await expect(middleware.tx(makeContext(makeAccount(AccountRole.User)), [tx])).rejects.toThrow()
expect(next.tx).not.toHaveBeenCalled()
```

Test create, change and remove, each with a user who may do it and one who should be refused, and once inside a `TxApplyIf`.

### Svelte component

Only some packages are prepared: they have a transformer for `.svelte` files, usually `test/svelte-transformer.cjs`, and use it in `jest.config.js` (`gif-resources`, `presentation`, `tracker-resources`, `chunter-resources` and others). Copy both files from `plugins/gif-resources` to add it to a package.

```ts
/** @jest-environment jsdom */
import { tick } from 'svelte'
import GifPickerPopup from '../components/GifPickerPopup.svelte'

jest.mock('@hcengineering/ui', () => ({
  Label: jest.requireActual('./mocks/LabelMock.svelte').default
}))

const target = document.createElement('div')
const popup = new GifPickerPopup({ target })
await tick()
expect(target.querySelectorAll('[role="tab"]')).toHaveLength(2)
```

Mock `@hcengineering/ui` and `@hcengineering/presentation`: the real packages load the whole UI. The transformer removes styles and types. Complete example: `plugins/gif-resources/src/__tests__/GifPickerPopup.test.ts`.

### Account service

`server/account/src/__tests__/operations.test.ts` mocks the `AccountDB` and the token functions. `operatorInjection.test.ts` lists methods that must refuse query operators; add yours when it takes an id.

### UI tests

`tests/sanity/tests`, Playwright with page objects in `tests/sanity/tests/model`. When you change a text, a label or the structure of a screen, search there for the old one: many selectors use visible English text.

## Proof in the running app

Follow `.agents/skills/dev-environment/SKILL.md`. In short:

| Changed | Then |
| --- | --- |
| `plugins/*`, `packages/*` | nothing, the dev server reloads the page |
| Server plugin, middleware, service | rebuild the image of that service, then `up` |
| `models/*` | rebuild `transactor` and `workspace`, then `up` |
| New dependency or package | install, build and validate first |

Do not touch another running environment on the machine. If you cannot start one, say that the change was not seen in the app.

What to look at for a feature: create, edit and delete; a second browser window with another user, for live updates and rights; a guest; the browser console; the transactor log for "failed to process trigger".

## Error messages

| Message | Meaning and fix |
| --- | --- |
| `Another Rush command is already running in this repository` | One Rush command per checkout. Wait for the other |
| `The project name "..." passed to "--to" does not exist in rush.json` | Wrong name, you are inside `foundations/*`, or the package is not a Rush project (`love-agent`) |
| `Found N mis-matching dependencies` | Use the version range the other packages use. It can be lower than the `version` in the dependency's own `package.json` |
| `pnpm-lock.yaml is not up to date`, `rush update` requested | `package.json` changed. Run `rush update` |
| `Cannot find module '@hcengineering/x' or its corresponding type declarations` | `types/` is missing or old: `rush validate --to` the package. Or the dependency is not in `package.json` |
| `The command "test" is not defined` | The package has no such script. `rush test` skips it without a word |
| `'identify' overwrites 'X' for plugin:kind` | Two `plugin()` or `mergeIds()` calls declare the same id |
| `class not found: plugin:class:X` | Not in `builder.createModel`, its model comes later in the list, or the plugin is disabled |
| `Class 'x' should not specify its own domain` | An ancestor has a domain already. Remove yours |
| `createDoc cannot be used for objects inherited from AttachedDoc` | Use `addCollection` |
| `createDoc cannot be called for DOMAIN_MODEL classes with non-model space` | Model documents belong in `core.space.Model` |
| `platform:status:NoLocationForPlugin` | `addLocation` is missing for the plugin. In the transactor log it appears as `Unhandled Rejection` |
| `object presenter not found for class=...` | The class has no `view.mixin.ObjectPresenter` |
| `platform:status:ResourceNotFound` | The default export of the `-resources` package lacks this name, or `kind` and name differ |
| `platform:status:NoLoaderForStrings`, `No translations found for plugin` | `addStringsLoader` or the language file is missing |
| `platform:status:InvalidId` | A text where an id was expected |
| `platform:status:AccountMismatch` | `modifiedBy` of a transaction is not the sender's social id |
| `platform:status:Forbidden` | A middleware or validator refused. Its name is in the transactor log |
| `platform:status:BadRequest` for a transaction | Fields that `NormalizeTxMiddleware` does not accept |
| `Rate limit` | Too many requests. Group writes with `apply()`, load with `$in` |
| `failed to process trigger` in the log | A trigger threw. The user's change is stored, the effect is missing |
| `Failed to run migration` in the log | The state is not recorded and runs again at the next upgrade |
| `required model transactions were not applied` | See `docs/model-upgrade.md` |
| `SECRET must not be a publicly known default value` | Set a real secret, see `dev/token-secret.md` |
| `ctx.info is not a function` in a test | The fake context needs `info`, `warn`, `error` and `with`. Or use `new MeasureMetricsContext('test', {})` |

## Mistakes from the history

| What happened | Rule | Commit |
| --- | --- | --- |
| Language files with the root key `"gif"` instead of `"string"`: every label showed its id | Copy an existing language file | 7a170bb76 |
| Deleting a library entry also deleted the file that old messages show | Before deleting, find out who else holds the id | 7a170bb76 |
| The rule "only the owner may remove" existed only as a disabled button | Enforce on the server | 7a170bb76 |
| Message sent to the previous chat after switching quickly | Check that an answer still belongs to the current input | 3568f7cfb |
| `hasWorkspacePermission` was always true: `findOne` gave `null`, the code compared with `undefined` | Know what your `findOne` returns; test the negative case | 698b287e6 |
| Bare text as `IntlString`: `Invalid Id` in the settings | Always an id | 0bb3a3f9a |
| `'key' in mixin` was always false, because mixins are proxies with only `get` | Read the property and compare with `undefined` | 6221a8059 |
| An enum read while modules were still loading in a circle | Do not use imported values at the top level of a module; read them inside a function | 2b5c3fc1d |
| Deleting a room deleted its meeting minutes | Removing a parent removes its collections. Move them first | 26b06d4bb |
| `limit` before a filter in code: documents missing | Filter in the query | 97f0a8dae |
| New workspace without a default category, so "create" had nothing to offer | Defaults need an `upgrade` step for new and for existing workspaces | 06eba5d70 |
| Documents missing from a "not equal" filter because the field did not exist | Missing fields count as not equal; test with old documents | b898a22df |
| Two dialogs created the same report twice | Fixed id with `notMatch` in `apply()` | 465b35229 |
| Tokens and codes in logs | Log values you chose, not whole objects | 6c960dd71, 5ff28672c |
| A dangling entry in `pnpm-lock.yaml` after a merge | Never merge the lockfile by hand | c56ca430e |

## When a check fails and the code looks right

1. `rush validate --to` the package: old `lib/` or `types/`.
2. `rush install`: the branch has other dependencies.
3. Read the full error in `<package>/.validate/validate-err.log`, `<package>/.svelte-check/svelte-check.log` or `<package>/rush-logs/`.
4. Check on the untouched branch, in a second checkout, whether it fails there too. Some tests are known to depend on timing. Say so instead of changing them.
5. Last resort: delete `common/temp/build-cache` and build again.

A Jest run that prints its result and does not end has an open timer or connection. `TriggersMiddleware`, for example, starts an interval: call `await middleware.close()` in `afterEach`. Give long commands a time limit, so an open handle does not block you.
