<!-- SPDX-License-Identifier: EPL-2.0 -->

# Where everything goes

`check-structure.mjs` enforces this page.

```text
apps/web/
  src/
    main.tsx                    start: platform, then <App/>
    app/                        frame: routes, popup host, status bar, notifications
    components/
      ui/                       shadcn components, adapted to the app
      icons/                    svg icons
      shared/                   compositions that know nothing about documents
      presentation/             components that know the client, classes or spaces
    features/<plugin>/          one folder per plugin
      pages/                    opened by a route or an application of the workbench
      components/               everything else
      hooks/                    data and state of this feature
      lib/                      logic without React
    hooks/                      hooks for all features
    lib/                        logic without React for all features
    platform/                   the seam to the existing code: popups, placeholders
    styles/                     tokens
    gallery/, test/             development tools
  review/                       results of reviews
```

`<plugin>` is the plugin's folder name without `-resources`: `plugins/tracker-resources` → `features/tracker`. Subfolders of the original stay: `components/issues/edit/SubIssues.svelte` → `features/tracker/components/issues/edit/sub-issues.tsx`.

## One answer per kind

| Kind | Place and name | Example |
| --- | --- | --- |
| shadcn component | `components/ui/<name>.tsx`. All are installed. Add variants there, do not wrap to restyle | `ui/button.tsx`, variant `success` for the app's `positive` |
| Shared composition | `components/shared/<name>.tsx` | `EditBox.svelte` → `shared/text-field.tsx` |
| Data-aware shared component | `components/presentation/<name>.tsx` | `MessageBox.svelte` → `presentation/message-box.tsx` |
| Feature component | `features/<plugin>/components/<name>.tsx` | `ModelView.svelte` → `features/devmodel/components/model-view.tsx` |
| Part of a component | beside it, named after it | `model-view-row.tsx` |
| Page | `features/<plugin>/pages/<name>.tsx`. A page is what `ui.metadata.Routes` or a `workbench.class.Application` names | `Issues.svelte` → `features/tracker/pages/issues.tsx` |
| Route | the first part of the path: `ui.metadata.Routes` in `dev/prod/src/platform.ts`, unchanged. The rest: the page reads `useStore(location).path` | `/workbench/<workspace>/tracker/<project>` |
| Address of a page | a function that returns a `Location`, in `features/<plugin>/lib/routes.ts`. An existing one is imported | `getIssueLocation(issue)` |
| Going there | `navigate(location)` from `@hcengineering/ui` in a handler, `<NavLink>` in markup | |
| Hook | `hooks/use-<name>.ts` of the feature; `src/hooks` when two features need it | `use-query.ts` |
| State of one component | `useState` in it | open, search text |
| State shared by a few components | lifted to their parent, passed as props | |
| State shared by distant components | a `writable` or `derived` from `svelte/store` in `lib/<name>-store.ts`, read with `useStore` | `permissionsStore` |
| State in the address | the `Location` | open document, selected tab of a page |
| State that survives a reload | `localStorage` through the existing helpers | `setTreeCollapsed` |
| Live data | `useQuery(_class, query, options)` | issues of a project |
| One-time read | `getClient().findOne` in a handler, or in a hook of the feature | |
| Write | `getClientWithTxErrors()` in a handler. `getClient()` only when nobody has to know about a failure | `createDoc` in a dialog |
| Business logic | existing: import its file. New or from a `.svelte` file: `lib/<name>.ts` with a test | `getStatus()` of `ApiTokens.svelte` → `features/setting/lib/api-tokens.ts` |
| Permission | `usePermissions()` from `@/hooks/use-permissions`; a rule of a feature: its existing function, with `permissionsStore` | `canChange(issue)` |
| Type | in the file that owns it, exported with it. Types of documents come from `@hcengineering/<plugin>` | `TextFieldProps` |
| Text | `<IntlLabel label={…} params={…}/>` in markup, `useTranslate(…)` for attributes | |
| New text | the id in the plugin as before, and the key in all 14 files of `plugins/<plugin>-assets/lang`. Shared: `packages/ui/lang` and its `plugin.ts` | |
| Text only for developers | `getEmbeddedLabel('…')`. Also for a text from a user where an `IntlString` is needed | `devmodel` |
| Icon of the app | `components/icons/icon-<name>.tsx`: `convert-icons.mjs <file>` writes it. Missing icon: run it, two agents get the same file | `<IconAdd/>` |
| Icon given as data | `<Icon icon={…}/>` | `tracker.icon.Issue` |
| Class names with conditions | `cn(…)` from `@/lib/cn` | `cn('px-2', open && 'bg-selected')` |
| Colour, radius, font | a token in `styles/globals.css`, used as a class | `text-muted-foreground` |
| Popup, dialog | see below | |
| Component by id | `<Component is={plugin.component.Name} props={{…}}/>` | |
| Function by id | `getResource(id)` | actions of the model |
| Extension point | `<ComponentExtensions extension={…}/>` | |
| Story | beside the component: `<name>.story.tsx` | |
| Test | beside the file: `<name>.test.tsx` or `.test.ts` | |
| Review result | `apps/web/review/<story>.json` | |

File names are kebab-case. Exports are named, with the PascalCase form of the file name: `text-field.tsx` exports `TextField`. Only stories have a default export.

## Who may import whom

| From | May import |
| --- | --- |
| `components/ui` | other `ui`, Base UI, lucide, `@/lib/cn`. Nothing of the platform, no texts |
| `components/icons` | `shared/icon` |
| `components/shared` | `ui`, `icons`, `shared`, `hooks` except `use-query`, `lib`, `platform`; of the platform only `core`, `platform`, `theme`, `ui`, `analytics` |
| `components/presentation` | the above, `presentation`, `use-query`, all plugins |
| `features/<x>` | the above; of another feature only `components/` and `hooks/` |
| `hooks` | `hooks`, `lib`, `platform`, all plugins |
| `lib` | `lib`, all plugins. No React |
| `app` | everything |

- `@/…` for another folder, `./…` for the same one.
- **Logic in `-resources`:** import the file, `@hcengineering/tracker-resources/src/issues`. The index loads the whole plugin.
- **Logic in `ui` and `presentation`:** import from the package, `import { navigate } from '@hcengineering/ui'`. Names of Svelte components from there are an error; the message says what to use.
- Reused code that calls `onDestroy`, `getContext` or `createEventDispatcher` throws with an explanation. Write a hook for that part.

## Popups and dialogs

| Situation | Use |
| --- | --- |
| Trigger and content are in the same file: menu, popover, tooltip, select | shadcn `DropdownMenu`, `Popover`, `Hint`, `SelectField`: the content as children |
| Opened by an action, by logic, by id, or returns a result to another file | `showPopup(Component, props, position, onClose)` from `@/platform/popups` |
| Yes or no | `showPopup(MessageBox, …)` |
| Create or edit | `showPopup(CreateX, props, 'top')`, and `CreateX` renders `<Card>` |

A component for `showPopup` extends `PopupProps<Result>` and calls `onClose(result)`. `onClose()` means cancelled. The host gives the surface, the shadow, the position, Escape, the click outside and the focus: the component has none of them, only its padding and width. Its title is a `<PopupTitle>` from `@/platform/popup-context`, which also names the popup for screen readers (`className='sr-only'` when the original shows none). `usePopupGuard(() => boolean)` protects typed input.

Inside `PopoverContent` or `HoverCardContent` a popup component has no host: wrap it in `<PopupContext value={undefined}>` and name the content with `aria-label`. `shared/select-field.tsx` does it.

**The result of Escape and a click outside is `undefined`**, also where the original gave `false`. Callers check for the value they want, not for `false`.

**Prop names** of a component that is opened by id or from reused logic stay exactly as in Svelte, because that code passes them. All others follow React: `value` and `onValueChange`, `open` and `onOpenChange`, `onSelect`, `className` last.

## Plugins

`dev/prod/src/platform.ts` registers texts, icons, settings and the location of all plugins, for both apps. `getResource('tracker:component:CreateIssue')` loads the index of `tracker-resources`; its functions are used as they are, and its `.svelte` imports become the React versions. So the ids in the database keep working, and a converted component needs no registration.

A new component that has no Svelte version gets its id as before, in `plugins/<x>/src`. The index of `-resources` cannot name it while the Svelte app exists; ask in the report.

## Theme

`packages/theme` defines the colours for light and dark. `styles/globals.css` maps them to tokens, once for both. Use only these classes:

| Purpose | Classes |
| --- | --- |
| Text, strong to weak | `text-caption`, `text-foreground`, `text-muted-foreground`, `text-faint` |
| Surfaces | `bg-background`, `bg-card` (panel), `bg-popover`, `bg-header`, `bg-sidebar`, `bg-overlay` |
| Rows and quiet controls | `bg-muted`, `hover:bg-hover`, `active:bg-pressed`, `bg-selected`, `bg-accent` (item in a menu), `bg-field` (filled input) |
| Lines | `border-border` (default), `border-input` |
| Meaning | `primary`, `secondary`, `destructive`, `success`, `warning`, `link` with `text-`, `bg-`, `border-` |
| Text size | `text-xs` 12px, `text-control` 13px in controls, `text-sm` 14px (default), `text-base` 16px, `text-xl` 20px |
| Corners | `rounded-sm` 4px, `rounded-md` 6px, `rounded-lg` 8px, `rounded-xl` 12px |

- Sizes in `rem` through Tailwind's scale, `p-4` is 1rem. The app has a small font setting that changes the root size.
- `[…]` values only for a measure of the original that the scale does not have.
- A colour from data (status, tag, person): `getPlatformColorDef` and the other functions in `packages/ui/src/colors.ts`, set as a variable: `style={{ '--tag-color': color }}` with `bg-(--tag-color)`.
- An svg icon takes a colour from data through `fill`: `<Icon icon={…} fill={color}/>`.
- Old variables without `theme-` in their name, such as `--dark-color` or `--divider-color`: `where.mjs` prints the nearest token. Small differences are fine.
- The text of the original has the line height of the font. Tailwind's is larger: add `leading-5` or `leading-4.5` when the height differs in the picture.
- A colour without a token: use the nearest and name it in the report. The owner of `globals.css` decides.

## Performance

- No React Compiler and no `memo` by habit: some platform stores change their value in place, and a cached render would miss it.
- Long lists: `[content-visibility:auto]` with a height on the rows. It does nothing for table rows: give the query a `limit` if the original has one, otherwise report the number of rows and the time.
- An overlay per row (`HoverCard`, `DropdownMenu`) is fine. One shared overlay for the whole table is slower, because all rows render again.

## Licence

New file: `// SPDX-License-Identifier: EPL-2.0`. Translated file: the `Copyright ©` lines of the original, then that line. An original with PolyForm Shield: keep its whole notice instead.
