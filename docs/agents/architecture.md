<!-- SPDX-License-Identifier: EPL-2.0 -->

# Architecture

How the parts work together, with the functions and files that do it. Read `AGENTS.md` first for the overview and the basic concepts.

## Services

"Core" means the app does not work without it. The dev column says whether `dev/docker-compose.yaml` starts it. Ports are the ones used there or the default in the code.

### Core

| Service | Code | Port | What it does | Talks to |
| --- | --- | --- | --- | --- |
| front | `pods/front` → `server/front` | 8087 | Serves the web app and `/config.json`, the addresses and public settings for the browser. Old file routes under `/files` | storage, account |
| account | `pods/account` → `server/account-service`, `server/account`, `pods/authProviders` | 3000 | Login, sign-up, sessions, workspaces, members, roles, invites, social ids, integrations. Own database schema | database, queue, mail |
| transactor | `pods/server` → `foundations/server/packages/server`, `server/server-pipeline` | 3332 | One pipeline per open workspace: queries, transactions, triggers, live updates. WebSocket and REST (`src/rpc.ts`) | database, account, fulltext, queue, storage |
| workspace | `pods/workspace` → `server/workspace-service`, `server/tool` | none | Creates, upgrades, archives, restores and deletes workspaces. Runs migrations | database, account, storage, queue, transactor |
| collaborator | `pods/collaborator` → `server/collaborator` | 3078 | Common editing of rich text with Yjs (Hocuspocus) | storage, account, transactor |
| datalake | `services/datalake/pod-datalake` | 4030 | Stores and serves files | database, S3 or MinIO |

### Optional, started in development

| Service | Code | Port | What it does | Input |
| --- | --- | --- | --- | --- |
| fulltext | `pods/fulltext`, `server/indexer` | 4702 | Keeps the search index in Elasticsearch and answers searches | topics `tx`, `workspace`, `fulltext` |
| rekoni | `services/rekoni` | 4004 | Extracts text from PDF, DOC and other files; reads résumés | HTTP |
| hulylake | `foundations/hulylake` (Rust) | 8096 | Storage for message histories and other appendable blobs | HTTP |
| stats | `pods/stats` | 4900 | Collects metrics of the other services | HTTP |
| process | `services/process` | none | Runs automations of the `process` plugin | topic `process` |
| time-machine | `services/worker` | none | Timers: stores an event and sends it to a topic when due | topic `timeMachine` |
| events-processor | `services/notification/pod-events-processor` | none | Creates scheduled notifications, for example calendar reminders | queue |
| rating | `services/rating` | none | Calculates ratings | topics `tx`, `workspace` |
| stream | `foundations/stream` (Go) | 1080 | Transcodes and streams recordings | HTTP |
| media | `pods/media` | none | Requests transcoding of new videos and stores the result | topic `tx`, `stream.transcode.*` |
| preview | `pods/preview` | 4040 | Thumbnails | HTTP |
| link-preview | `pods/link-preview` | 4041 | Title and image of a linked page | HTTP |
| print | `services/print/pod-print` | 4005 | PDF of a page through a headless browser | HTTP |
| sign | `services/sign/pod-sign` | 4006 | Signs PDF files | HTTP |
| export | `services/export/pod-export` | 4009 | Exports documents, also to another workspace | HTTP |
| analytics-collector | `services/analytics-collector/pod-analytics-collector` | 4017 | Receives usage events | HTTP |
| backup, backup-api | `pods/backup`, `services/backup/backup-api-pod` | 4039 | Makes backups; lists and serves them | timer, HTTP |
| hulykvs, hulygun | external images, listed in `pods/external/services.d` | 8094 | Key-value store; event worker. Their code is not in this repository | HTTP, queue |

### Optional, started only when configured

| Service | Code | What it does |
| --- | --- | --- |
| love | `services/love` | Meetings with LiveKit: tokens, recordings, webhooks. `dev/docker-compose.love.yaml` |
| ai-bot | `services/ai-bot/pod-ai-bot` | AI chat, translation, meeting summaries |
| love-agent | `services/ai-bot/love-agent` | Live transcription. Not a Rush project: own `package.json` and lockfile |
| translate | `services/translate` | Translates messages; reads topic `tx` |
| github | `services/github/pod-github` | Two-way sync with GitHub |
| gmail, telegram, telegram-bot, calendar, calendar-mailer | `services/gmail`, `services/telegram`, `services/telegram-bot`, `services/calendar` | Integrations with these products |
| mail, mail-worker | `services/mail` | Sends mail through SMTP or SES; receives mail as messages |
| notification | `services/notification/pod-notification` | Sends web push |
| billing, payment | `services/billing`, `services/payment` | Usage and subscriptions. `dev/docker-compose.ext.yaml` |

`dev/tool` is the admin command line (`rushx run-local`), `dev/import-tool` imports data, and `foundations/core/packages/api-client` is the public client for scripts.

**Infrastructure:** CockroachDB or PostgreSQL (MongoDB still works for workspace data, without card-based chat), Redpanda as the queue, Elasticsearch, MinIO or S3. `hulypulse`, named in `ARCHITECTURE_OVERVIEW.md`, was replaced by transient documents in the transactor (`docs/memory/pulse.md`).

## A change, from click to the other browser

```mermaid
sequenceDiagram
  participant A as Browser A
  participant S as SessionManager
  participant P as Pipeline
  participant D as Database
  participant Q as Queue
  participant B as Browser B
  A->>A: createDoc builds a TxCreateDoc
  A->>S: tx over the WebSocket (Connection)
  S->>P: ClientSession.tx, contextData = account and role
  P->>P: identity, permissions, validators
  P->>D: TxMiddleware stores the transaction
  P->>D: DomainTxMiddleware writes the document
  P->>P: sync triggers return more transactions
  P-->>A: result
  P-->>A: BroadcastMiddleware sends all transactions
  P-->>B: the same, if B may see the space
  P->>Q: QueueMiddleware, topic tx
  B->>B: LiveQuery.tx updates results, createQuery callbacks run
  P->>P: async triggers, then a second broadcast
```

Points that surprise:

- The browser's `LiveQuery` decides itself whether a changed document still matches each open query. A query that the client cannot evaluate, for example with `$search`, is asked again from the server.
- Classes with `presentation.mixin.InstantTransactions` (chat messages, reactions) appear on the author's screen before the server answers.
- More than 10,000 transactions at once are replaced by one `BulkUpdate` event, and clients reload the affected classes.
- `TxApplyIf` with the same `scope` run one after another. That is how "check, then write" becomes safe.

## The transactor pipeline

`createServerPipeline` in `server/server-pipeline/src/pipeline.ts` builds a chain of middleware. Each has `tx`, `findAll`, `domainRequest` and `handleBroadcast`, and calls the next one with `provideTx` or `provideFindAll`. The order is the meaning. Grouped:

| Step | Middleware | Effect |
| --- | --- | --- |
| Read helpers | `Lookup` | Resolves `lookup` for documents of the model |
| Clean and identify | `NormalizeTx`, `Identity`, `Modified`, `Rank` | Drops unknown fields; the author must be the sender; server time; list position |
| Access | `FindSecurity`, `PluginConfiguration`, `Private`, `SpaceSecurity`, `SpacePermissions`, `GuestPermissions`, `TxValidator`, `Configuration` | Allowed query options, modules, personal data, spaces, roles, guests, rules of single classes, owner settings |
| Context | `ContextName`, `MarkDerivedEntry`, `Communication`, `UserStatus` | Entry point for transactions made by triggers sits here, so they skip the checks above |
| Unpack | `ApplyTx`, `Versioning`, `Identifier`, `TxValidator.createDerived` | `TxApplyIf` conditions; versions of cards; numbers such as `TSK-12` |
| Feature rules | `Gif`, `WorkspaceNotificationDefaults` | Rules of single plugins |
| Store the transaction | `Transient`, `Tx` | Short-lived documents stop here; others go to the `tx` table |
| React | `Triggers`, `FullText` | Runs triggers; answers `$search` |
| Order and cache | `LowLevel`, `TxOrdering`, `QueryJoin`, `LiveQuery` | One change per document at a time; shares equal queries |
| Database and output | `DomainFind`, `DomainTx`, `Queue`, `DBAdapterInit`, `Model`, `DBAdapter`, `Broadcast` | Picks the table; queue; model in memory; adapters; live updates |

A check placed after `ApplyTx` sees single transactions; before it, they may be nested in a `TxApplyIf` and the check must unpack them.

`TriggersMiddleware.processDerived` first handles removed documents (their collections go too), collection counters and moves, then the sync triggers. Async triggers are queued in `contextData.asyncRequests` and run after the broadcast of the first result.

## The model

`models/all/src/index.ts` runs every `createModel(builder)`. `pods/server` writes the result to `bundle/model.json` when it is bundled (`rushx get-model`). At start, `ModelMiddleware` joins this system model with the model transactions of the workspace, such as custom fields and project types, and keeps both in memory (`Hierarchy`, `ModelDb`).

Consequences:

- A new class, view, action or trigger needs a new transactor image, not a migration.
- The browser loads the model at connect and caches it in IndexedDB (`plugins/client-resources/src/index.ts`). It asks with a hash and gets either nothing or everything.
- The browser removes the parts of disabled plugins (`returnUITxes`). Services remove UI classes.
- The database adapter creates a missing table when a pipeline starts (`createTables` in `foundations/server/packages/postgres/src/utils.ts`). A new domain needs no SQL.
- Columns that are not in `domainSchemas` (`foundations/server/packages/postgres/src/schemas.ts`) are stored in a JSON column `data`. Add a schema only when a field needs its own column for speed.

### Creating and upgrading workspaces

`server/workspace-service` asks the account service for work (`getPendingWorkspace`). A workspace is picked for upgrade when its version is lower than the service's `MODEL_VERSION`, which comes from `common/scripts/version.txt`. `upgradeModel` in `server/tool/src/index.ts` then runs, for every plugin in `migrateOperations`:

1. `preMigrate`: raw data, before the new model is active;
2. `migrate`: raw data with `MigrationClient`;
3. `upgrade`: normal transactions through a client.

`tryMigrate` and `tryUpgrade` record each finished `state` in `DOMAIN_MIGRATION`. A failing step is logged and skipped, and tried again at the next upgrade. After repeated failures of the whole upgrade, the workspace goes to `upgrade-failed` (`server/workspace-service/UPGRADE-FAILURES.md`).

## Login and opening a workspace

1. The browser loads `/config.json` from the front and sets the metadata (`dev/prod/src/platform.ts`).
2. The login form (`plugins/login-resources/src/utils.ts`) calls the account service through `getClient(accountsUrl, token)` from `account-client`: `login`, `loginOtp`, `signUp` or a provider in `pods/authProviders`. The answer holds a token without a workspace.
3. Opening `/workbench/<url>` runs `connect()` in `plugins/workbench-resources/src/connect.ts`. It calls `selectWorkspace` (`server/account/src/utils.ts`), which checks the membership and returns a token for this workspace, the role and the transactor's address.
4. If the workspace is still being created or upgraded, `connect()` waits and shows progress.
5. `GetClient` in `plugins/client-resources` opens the WebSocket. The transactor's `addSession` asks the account service who the token belongs to, creates or reuses the workspace pipeline and answers `hello`.
6. `createClient` (`foundations/core/packages/core/src/client.ts`) loads the model. `setClient` (`packages/presentation`) creates the live queries. The UI starts.
7. When the server and front versions differ, the page reloads once. After a lost connection, `Connection` reconnects and live queries refresh (`docs/connection_reconnect.md`).

**Identity.** An account (`AccountUuid`) belongs to a person and has several social ids (`PersonId`): e-mail, GitHub, Google and so on. `modifiedBy` and `createdBy` hold social ids. In the UI, use the stores in `plugins/contact-resources/src/utils.ts`, for example `employeeByPersonIdStore`; on the server, `getAccountBySocialId` from `server-contact`.

## Files

1. `uploadFile(file)` in `packages/presentation/src/file.ts` asks the upload guard (plan limits), creates a blob id and uploads through `FileStorage` (`foundations/core/packages/storage-client`): one request for small files, multipart for large ones.
2. `datalake` stores the content in S3 and the metadata in its own tables. Equal content is stored once.
3. The feature then creates a document with the id: `Attachment.file`, `FileVersion.file`, `WorkspaceGif.blob`. There is no link back, so deleting a document does not always delete the blob.
4. `getFileUrl(id, name)` gives the address to show or download it, `getBlobRef` and `getPreviewThumbnail` in `preview.ts` a smaller image.

On the server, use the `StorageAdapter` (`control.storageAdapter` in a trigger, `buildStorageFromConfig` in a service). `STORAGE_CONFIG` picks the provider.

## Full-text search

- **Index.** `fulltext` reads the topic `tx`. `FullTextIndexPipeline` (`server/indexer/src/indexer/indexer.ts`) loads the document, collects the fields with `@Index(IndexKind.FullText)`, text of attached files through `rekoni`, and child documents, and writes to Elasticsearch.
- **Filter in a list.** A query with `$search` is caught by `FullTextMiddleware`, which gets matching ids from `fulltext` and adds them to the normal query. Space rules still apply.
- **Global search and mentions.** `searchFulltext` uses the title fields from `serverCore.mixin.SearchPresenter` (`models/server-X`) and the categories in `presentation.class.ObjectSearchCategory` (`models/X`).
- **After changing what is indexed,** existing documents need `client.reindex(domain, classes)` in a migration. Example: `models/tracker/src/migration.ts`.

## Notifications

1. A transaction on a class with `activity.mixin.ActivityDoc` starts `ActivityMessagesHandler` (`server-plugins/activity-resources/src/index.ts`), an async trigger. It writes a `DocUpdateMessage` for the activity feed.
2. The same trigger asks the notification code who follows the document: `core.class.Collaborator` documents, created from `ClassCollaborators` fields such as `assignee` and `createdBy`.
3. `isShouldNotifyTx` (`server-plugins/notification-resources/src/utils.ts`) finds the matching `NotificationType`s by `txClasses`, `objectClass` and `field`, and checks the person's settings for each provider. The author gets none unless `allowedForAuthor` is set.
4. An `InboxNotification` is created and reaches the inbox as a normal live update. More triggers react to it: `PushNotificationsHandler` for browsers and phones, the gmail server plugin for mail, telegram for the bot.
5. `OnInboxNotificationCreate` sends the topic `workspace-member-unread`, so that other workspaces of the person can show a dot.

Messages of card-based chat have their own notifications in `foundations/communication/packages/server`.

## Common editing of text

1. A field of the type `TypeCollaborativeDoc()` holds only a `MarkupBlobRef`, the id of a saved snapshot. Plain `TypeMarkup()` fields hold the text itself and have no common editing.
2. `CollaborativeTextEditor` in `plugins/text-editor-resources` opens a Yjs document with `createRemoteProvider` (`src/provider/utils.ts`), over a WebSocket to the collaborator.
3. The collaborator checks the token (`extensions/authentication.ts`), loads the content from storage (`storage/platform.ts`) and shares every keystroke with the other editors. The transactor is not involved.
4. Ten seconds after the last change, at the latest after a minute, `saveDocument` writes the Yjs data and a JSON snapshot to storage, and `saveDocumentToPlatform` updates the field in the transactor. That transaction causes activity, notifications and indexing.
5. Code that needs the text without an editor uses `getMarkup`, `createMarkup` and `updateMarkup` from `packages/presentation/src/collaborator.ts`, or `collaborator-client` on a server. Never write the snapshot field by hand: open editors would overwrite it.

The content model is ProseMirror JSON. Conversions are in `foundations/core/packages/text*`: `text-core` (JSON), `text-html`, `text-markdown`, `text-ydoc`. A new node needs an extension in `foundations/core/packages/text`, the converters, the editor in `text-editor-resources` and the read-only viewer in `packages/presentation/src/components/markup`.

## Two chat systems

- **Classic:** `chunter`. Messages are documents (`ChatMessage extends ActivityMessage`), sent as transactions. Comments on issues use it.
- **Card-based:** `card`, `communication`, `chat`. Messages are not documents. They are events in the domain `communication`, handled by `CommunicationMiddleware` (`server/server-pipeline/src/communication.ts`) and `foundations/communication/packages/server`, with their own tables and message files in hulylake. The browser uses `getCommunicationClient()`. Triggers do not see these messages, and they need `COMMUNICATION_API_ENABLED` and an SQL database.

Check which one a screen uses before changing it.

## Presence and other short-lived data

Classes in `DOMAIN_TRANSIENT` live in the transactor's memory only and disappear after the time in the mixin `core.mixin.TransientTTL`. Typing and "who is viewing" work this way, through normal transactions and live queries. See `docs/memory/pulse.md`.

## Queue

`getPlatformQueue` (`foundations/server/packages/kafka`) connects with `QUEUE_CONFIG`. Topics are in `QueueTopic` (`foundations/server/packages/core/src/queue/types.ts`). Names get the region as a prefix, so `QUEUE_REGION` of a service must equal the transactor's `REGION`. Messages are grouped by workspace, which keeps their order. A consumer may get a message twice; make its work safe to repeat.

| Topic | From | To |
| --- | --- | --- |
| `tx` | transactor (every change), datalake (new and changed files) | fulltext, media, gmail, mail-worker, love, translate, rating |
| `workspace` | workspace service, transactor | transactor, fulltext, love, rating |
| `fulltext` | fulltext, migrations | fulltext |
| `process` | process triggers, time-machine | process |
| `timeMachine` | process, calendar triggers | worker |
| `calendarEventCUD` | calendar triggers | calendar-mailer |
| `telegramBot` | telegram triggers | telegram-bot |
| `love-queue` | love | love |
| `workspace-member-unread` | notification trigger | account |

## Main plugins

Paths are `plugins/X` (types), `plugins/X-resources` (UI), `models/X`, `server-plugins/X-resources`.

| Plugin | Main classes and domain | Important files |
| --- | --- | --- |
| `task` | `Project`, `Task`, `TaskType`, `ProjectType`; `task` | `models/task/src/index.ts`, `plugins/task/src/utils.ts`. Base of tracker, lead, recruit, board |
| `tracker` | `Issue`, `Project`, `Component`, `Milestone`, `TimeSpendReport`; `task`, `tracker` | `models/tracker/src/{types,viewlets,actions,presenters}.ts`, `plugins/tracker-resources/src/components/CreateIssue.svelte`, `server-plugins/tracker-resources/src/index.ts` |
| `contact` | `Person`, `Organization`, `Channel`, `SocialIdentity`, mixin `Employee`; `contact`, `channel` | `plugins/contact/src/{index,utils}.ts`, `plugins/contact-resources/src/utils.ts` (people stores, permissions store) |
| `chunter` | `Channel`, `DirectMessage`, `ChatMessage`, `ThreadMessage`; `activity`, `chunter` | `plugins/chunter-resources/src/{channelDataProvider,utils}.ts` |
| `card` | `Card`, `MasterTag`, `Tag`; `card` | `models/card/src/index.ts`, `plugins/card-resources/src/{card,cardUtils}.ts` |
| `document` | `Document`, `Teamspace`, `DocumentSnapshot`; `document` | `plugins/document-resources/src/{utils,snapshots}.ts` |
| `activity` | `ActivityMessage`, `DocUpdateMessage`, `Reaction`; `activity`, `reaction` | `server-plugins/activity-resources/src/{index,references}.ts` |
| `notification` | `DocNotifyContext`, `InboxNotification`, `NotificationType`; `notification*` | `server-plugins/notification-resources/src/{index,utils,push}.ts`, `plugins/notification-resources/src/inboxNotificationsClient.ts` |
| `view` | `Viewlet`, `Action`, `FilteredView`, many mixins | `plugins/view/src/types.ts`, `plugins/view-resources/src/{utils,actions,actionImpl,selection,viewOptions}.ts`, `models/view/src/index.ts` |
| `workbench` | `Application`, `Widget` | `plugins/workbench-resources/src/connect.ts`, `components/{Workbench,SpecialView}.svelte` |
| `setting` | `SettingsCategory`, `WorkspaceSettingCategory`, `Integration` | `models/setting/src/index.ts`, `plugins/setting-resources/src/components/{Settings,WorkspaceSettings}.svelte` |
| `time`, `calendar` | `ToDo`, `WorkSlot`; `Event`, `Schedule`; `time`, `event` | `plugins/time-resources/src/components/PlanView.svelte`, `server-plugins/{time,calendar}-resources/src/index.ts` |
| `love` | `Room`, `Office`, `MeetingMinutes`; `love`, `meeting-minutes` | `plugins/love-resources/src/{meetings,liveKitClient,stores}.ts`, `services/love/src/main.ts` |
| `recruit`, `lead`, `hr` | `Vacancy`, `Applicant`, mixin `Candidate`; `Funnel`, `Lead`; `Department`, `Staff` | `models/recruit/src/types.ts`, `models/lead/src/types.ts`, `models/hr/src/index.ts` |
| `drive`, `attachment` | `Drive`, `File`, `FileVersion`; `Attachment`; `drive`, `attachment` | `plugins/drive/src/utils.ts`, `plugins/attachment-resources/src/utils.ts` |
| `process` | `Process`, `State`, `Transition`, `Execution`; `process` | `models/process/src/{index,triggers}.ts`, `services/process/src/main.ts` |
| `controlled-documents` | `ControlledDocument`, `DocumentMeta`; `documents` | `plugins/controlled-documents/src/docutils.ts` |
| `text-editor` | editor extensions and actions | `plugins/text-editor-resources/src/{components,kits,provider}` |

## Desktop app

`desktop` is Electron around the same plugins. It does not load the web bundle from the server: it has its own bundle, plugin list (`src/ui/platform.ts`) and `Config` type (`src/ui/types.ts`). `src/main` is the Node side (windows, tray, updates, screen sharing); the page reaches it only through `ipcMainExposed()` and `src/ui/preload.ts`. Consequences:

- Register every plugin twice, or once in each `extra.ts`. `gifRegistration.test.ts` checks the long lists, not the `extra.ts` files.
- A new setting in `config.json` needs the desktop `Config` type and `setMetadata` as well.
- An older desktop app can meet a newer server. New fields must be optional for it.
