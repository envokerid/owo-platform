<!-- SPDX-License-Identifier: EPL-2.0 -->

# Server guide

For triggers, validators, middleware, account methods, services and permission checks. The order of the middleware and the list of services are in `architecture.md`; complete code for each kind of change is in `recipes.md`.

## Where a rule belongs

| You want to | Use | Why |
| --- | --- | --- |
| Refuse a change that breaks a rule of one class | **Validator** (`serverCore.class.TxValidator`) | Runs before anything is stored. Rejects the whole request. Declared in the model |
| Let guests create or change a class | `core.mixin.TxAccessLevel` on the class, or a `ClassPermission` | Already enforced by `GuestPermissionsMiddleware` |
| Let owners configure who may do what in a space | `core.class.Permission` with roles of a `SpaceType` | Enforced by `SpacePermissionsMiddleware`, editable in the settings |
| Change other documents because of a change | **Sync trigger** | Its result is sent together with the change |
| Slow or optional reactions, calls to other services | **Async trigger**, or a queue topic and a service | The user does not wait |
| Something that needs ordering with storage, or applies to every class | **Middleware** | Most power, most risk. Last choice |
| Work on a schedule | `QueueTopic.TimeMachine` and `services/worker` | Survives restarts |

A trigger cannot refuse. `Triggers.applyTrigger` catches its error, logs "failed to process trigger" and goes on; the user's change stays.

## Triggers

```ts
export async function OnToDoRemove (txes: Tx[], control: TriggerControl): Promise<Tx[]>
```

- You get **all** matching transactions of a request, not one. Loop, and load related documents with one `$in` query.
- `txMatch` compares with the transaction, not the document: `objectClass` (subclasses are added for you), `_class`, `attachedToClass`, `collection`, `mixin`, or `'operations.status': { $exists: true }`.
- The document after a create: `TxProcessor.createDoc2Doc(tx)`. After an update: `control.findAll(control.ctx, tx.objectClass, { _id: tx.objectId }, { limit: 1 })`. After a removal it is gone; use `control.removedMap.get(tx.objectId)`.
- **Return** transactions built with `control.txFactory`. They carry the user who caused them. Use `control.apply(ctx, txes)` only when later code in the same trigger must see the result.
- For attached documents, wrap: `control.txFactory.createTxCollectionCUD(parentClass, parentId, space, 'collection', innerTx)`. Otherwise the counter of the parent is wrong.
- A trigger's result can start triggers again. Check that the change is still needed before returning it, or you create a loop.
- `control.findAll` ignores the caller's rights.
- `control.modelDb.findAllSync(...)` for model documents: no database access.
- `control.queryFind` keeps a live query for data that is read on every transaction, such as all spaces of a kind.
- `control.cache` lives as long as the workspace is open and is emptied every 30 minutes; `control.contextCache` lives for one request.
- `isAsync: true` runs after the first broadcast. Use it unless the user must see the effect at once.

Common mistake:

```ts
// Bad: one query per transaction, and it fires on every update of an issue
for (const tx of txes) {
  const issue = (await control.findAll(control.ctx, tracker.class.Issue, { _id: tx.objectId }))[0]
  result.push(control.txFactory.createTxUpdateDoc(issue._class, issue.space, issue._id, { priority: 1 }))
}

// Good: only what changed, one query, no result when nothing is to do
const ids = txes
  .map((tx) => tx as TxUpdateDoc<Issue>)
  .filter((tx) => tx.operations.status !== undefined)
  .map((tx) => tx.objectId)
if (ids.length === 0) return []
const issues = await control.findAll(control.ctx, tracker.class.Issue, { _id: { $in: ids } })
return issues
  .filter((it) => it.priority !== IssuePriority.High)
  .map((it) => control.txFactory.createTxUpdateDoc(it._class, it.space, it._id, { priority: IssuePriority.High }))
```

## Validators

`docs/tx-validators.md` is the reference. The points that are easy to miss:

- Throw `PlatformError` with a status. Any other error reaches the user as a plain "internal server error".
- `control.current(tx)` gives the stored document with earlier changes of the same request applied. Use it for rules such as "only the author".
- An update may use operators. Check `$push`, `$inc`, `$unset` and `$rename` as well as plain values; `TxProcessor.txHasUpdate(tx, 'field')` does it.
- Mixins on the document arrive as `TxMixin`, removal as `TxRemoveDoc`. Decide about each.
- System account and derived transactions are skipped unless you set `includeSystem` or `includeDerived`.
- Two requests at the same time can both pass. For "only one of these", use a fixed document id or `includeDerived` with a common apply scope.

## Middleware

Examples, short to long: `ModifiedMiddleware`, `ConfigurationMiddleware`, `GifMiddleware` (`server-plugins/gif/src/index.ts`, which explains its position and its races in comments).

- Extend `BaseMiddleware`, provide `static create`, always continue with `provideTx` or `provideFindAll`.
- State belongs to one workspace: there is one instance per pipeline. Free timers in `close()`.
- Unpack `TxApplyIf` when you sit before `ApplyTxMiddleware`.
- Reset caches when the documents they were built from change, also for `WorkspaceEvent.BulkUpdate`.
- Add it to `createServerPipeline` and explain the position in a comment. This is an upstream file: keep it to one line.

## Permissions

**Workspace roles.** `AccountRole` and `roleOrder` in `foundations/core/packages/core/src/classes.ts`. In middleware and validators the role is in `ctx.contextData.account.role` or `control.account.role`.

```ts
// Good
if (!hasAccountRole(control.account, AccountRole.Maintainer)) throw forbidden()
// Bad: locks out owners
if (control.account.role !== AccountRole.Maintainer) throw forbidden()
```

**Rules for each class.** Every class needs its own server-side rules for who may create, change and remove its documents. Test them with a user who should be refused. Write down the answer for each role before you choose the tool from the table at the top:

| Role | Who it is |
| --- | --- |
| `ReadOnlyGuest`, `DocGuest` | Visitors who only read what was opened for them |
| `Guest` | Invited from outside, for single spaces |
| `User` | Member of the workspace |
| `Maintainer` | Also manages members and most settings |
| `Owner` | Also manages the workspace itself: `DOMAIN_CONFIGURATION`, themes, removal |
| `Admin` | Administrator of the installation |

**Spaces.** Choose the space of a document with care, because it decides who the document is shown to. Attached documents use the space of their parent. Personal data goes to the personal space (`contact.class.PersonSpace`). Every member sees what is in `core.space.Workspace`.

**Space permissions.** A `SpaceType` has roles, each with `Permission`s. A permission names `txClass`, `objectClass` and optionally `txMatch`; with `forbid: true` it takes a right away. Example: `models/tracker/src/permissions.ts`, `models/document/src/permissions.ts`. The check in the UI is `checkPermission(client, permission, space)`.

## Account service

- Methods have the form `(ctx, db, branding, token, params, meta?)` and are registered in `getMethods` with `wrap`. `wrap` refuses revoked API tokens and parameters that contain query operators, and turns errors into statuses.
- The first line is `const { account, workspace, extra } = decodeTokenVerbose(ctx, token)`. The account comes from there, never from `params`.
- Check the role with `db.getWorkspaceRole(account, workspace)` and `getRolePower`, as `updateWorkspaceRole` in `utils.ts` does. Methods for other services check `verifyAllowedServices([...], extra)` and live in `serviceOperations.ts`.
- `assertString(value)` for every id from outside (830cdea3d). `db.x.findOne` returns `null`, not `undefined` (698b287e6).
- Two implementations exist: `collections/postgres` and `collections/mongo.ts`. A new field or collection needs both, and the types in `types.ts`.
- Schema changes: only add at the end of `getMigrations`, never edit an existing entry. Write SQL that works on CockroachDB and PostgreSQL, use `dbTypes[flavor]` for types and `IF NOT EXISTS`.

## Services

Start from `services/export/pod-export` (HTTP) or `services/worker` (queue).

- `src/config.ts` reads the environment once, with a list of missing variables in the error. The token secret goes through `requireTokenSecret(process.env.SECRET)`, which refuses the values published in this repository when `NODE_ENV=production`.
- At start, set the metadata: `setMetadata(serverToken.metadata.Secret, ...)`, `setMetadata(serverClient.metadata.Endpoint, accountsUrl)`, `setMetadata(serverToken.metadata.Service, 'my-service')`.
- `initStatisticsContext(name, {...})` gives a `MeasureContext` with logging and metrics.
- To act in a workspace, connect as a client: `getTransactorEndpoint(token)`, then `createClient(...)` from `server-client`. Close it afterwards; an open client keeps the workspace in memory.
- HTTP: `extractToken(req.headers)` verifies the signature. Then check `isTokenExpired(token)`, that `token.workspace` is the workspace of the request, and the role when it matters.
- A page from outside that the server fetches: use `packages/safe-fetch`, which blocks internal addresses.
- Consumers: `queue.createConsumer(ctx, topic, groupId, handler)`. An error thrown by the handler causes a retry, so catch what will never succeed. Close consumers and clients on `SIGTERM`.
- Images: `Dockerfile` copies `bundle/bundle.js`. A module that cannot be bundled is `external` in the `bundle` script and installed in the image.

## Logging

```ts
ctx.info('meeting closed', { workspace: ws.uuid, room: room._id })
ctx.error('failed to close meeting', { workspace: ws.uuid, err })
```

- A fixed message and the values as an object, so logs can be searched.
- Never: tokens, passwords, one-time codes, cookies, message text, full request objects. Several commits had to remove these (6c960dd71, 5ff28672c, 66e4ce2ef). A URL can contain a token too.
- Wrap slow parts: `await ctx.with('load-rooms', {}, async (ctx) => ...)`. It shows up in the metrics and traces.

## Performance

- Every query with user data needs `limit`, or a reason why the result is small.
- Read what you need: `projection: { _id: 1, space: 1 }`.
- `lookup` for one level of related documents; a `$in` query for several.
- Large amounts: `iterateAll`, or `client.traverse` in a migration. Not `findAll` of a whole domain.
- `limit` before a filter in code gives wrong results: filter in the query, or limit after filtering (97f0a8dae).
- Add an index with `@Index(IndexKind.Indexed)` for fields used in queries. Small domains should switch off the default ones with `core.class.DomainIndexConfiguration`.
- Clients are limited to `RATE_LIMIT_MAX` requests per window. A loop with one request per item will hit it; use `apply()`.
