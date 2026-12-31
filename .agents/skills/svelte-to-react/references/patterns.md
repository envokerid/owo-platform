<!-- SPDX-License-Identifier: EPL-2.0 -->

# Svelte patterns and their React version

The number of uses in this app is in brackets. The examples are from real files.

## A whole component

`packages/presentation/src/components/MessageBox.svelte`, shortened:

```svelte
<script lang="ts">
  export let label: IntlString
  export let params: Record<string, any> = {}
  export let dangerous: boolean = false
  export let action: (() => Promise<void>) | undefined = undefined
  const dispatch = createEventDispatcher()
  let processing = false
  async function submit(): Promise<void> {
    processing = true
    try { await action?.() } finally { processing = false }
    dispatch('close', true)
  }
</script>
<div class="msgbox-container">
  <div class="fs-title mb-4"><Label {label} /></div>
  <Button focus={!dangerous} kind={dangerous ? 'dangerous' : 'primary'} loading={processing} on:click={submit} />
</div>
```

```tsx
export interface MessageBoxProps extends PopupProps<boolean> {
  label: IntlString
  params?: Record<string, unknown>
  dangerous?: boolean
  action?: () => Promise<void>
}

export function MessageBox ({ label, params, dangerous = false, action, onClose }: MessageBoxProps): ReactNode {
  const [processing, setProcessing] = useState(false)

  async function submit (): Promise<void> {
    setProcessing(true)
    try {
      await action?.()
    } finally {
      setProcessing(false)
    }
    onClose?.(true)
  }

  return (
    <div className='flex flex-col gap-4 p-7'>
      <PopupTitle className='text-base text-caption'><IntlLabel label={label} /></PopupTitle>
      <Button autoFocus={!dangerous} variant={dangerous ? 'destructive' : 'default'} disabled={processing} onClick={() => { void submit() }}>
        {processing && <Spinner />}
        <IntlLabel label={presentation.string.Ok} />
      </Button>
    </div>
  )
}
```

The full version is `components/presentation/message-box.tsx`. A dangerous action starts with the focus at Cancel.

## Props [9,548]

- `export let x: T` → a required field of the props interface. With a default → optional, default in the parameter list.
- `export let x: T | undefined = undefined` → `x?: T`.
- An object or array as default (`= {}`) would be new on every render: use a constant above the component when it goes into a hook.
- `$$restProps`, `$$props` [19] → `...props`, typed with `ComponentProps<'div'>` or the props of the shadcn component.
- `export function focus()` and `bind:this={component}` → `ref` is a normal prop in React 19: `ref?: Ref<HTMLInputElement>`.
- `export let input: HTMLElement` that hands out an element → `ref`.

## Reactive statements [4,330]

Ask what the statement is for:

| Svelte | React |
| --- | --- |
| `$: items = types.map((x) => …)` a value | `const items = types.map((x) => …)` during render |
| the same, measurably slow | `useMemo` |
| `$: if (a !== undefined) load(a)` data | `useQuery`, or a hook of the feature |
| `$: dispatch('change', type)` tells the parent | call `onChange` in the handler that changed it |
| `$: if (autoSelect && selected === undefined) selected = items[0]?.id` a default | `const current = selected ?? items[0]?.id`. The parent has to know it: call it in the handler that submits, or let the parent compute it. The props `autoSelect` and `shouldUpdateUndefined` of the dropdowns are dropped for this: the caller passes `value={value ?? items[0]?.id}` |
| `$: search, (page = 0)` resets state | `key={…}` on the component, or set both in the handler |
| `$: document.title = title` something outside of React | `useEffect` |

```svelte
$: filteredObjects = value.filter((el) => (el.text ?? '').toLowerCase().includes(search.toLowerCase()))
```
```tsx
const filtered = value.filter((item) => (item.text ?? '').toLowerCase().includes(search.toLowerCase()))
```

An answer that arrives late must be ignored. Svelte code compares ids; an effect has its cleanup:

```tsx
useEffect(() => {
  let active = true
  void client.findOne(_class, { _id: id }).then((doc) => {
    if (active) setDoc(doc)
  })
  return () => { active = false }
}, [_class, id])
```

## Local state

- `let open = false` shown in the markup → `useState`.
- A timer, a last value, an element → `useRef`.
- State is not changed in place: `setItems([...items, item])`, not `items.push(item)`.
- Several values that change together → one `useState` with an object, or `useReducer` when the rules deserve a test.

## Stores [1,571]

```svelte
getPlatformColorDef(project.color, $themeStore.dark).icon
```
```tsx
const { dark } = useStore(themeStore)
getPlatformColorDef(project.color, dark).icon
```

- `$store = value` → `store.set(value)` in a handler.
- In a function that runs later: `get(store)` only in `lib/` and `hooks/`.
- A store made in a component for itself → `useState`.
- Useful ones: `themeStore`, `languageStore` (`theme`), `location`, `deviceOptionsStore`, `ticker` (`ui`), `employeeByIdStore`, `permissionsStore` (`contact-resources/src/utils`), `statusStore`, `focusStore`, `selectionStore` (`view-resources`).

## Live queries [619]

`ProjectFilterValuePresenter.svelte`:

```svelte
const projectsQuery = createQuery()
let projects: Project[] = []
$: projectsQuery.query(tracker.class.Project, { _id: { $in: ids } }, (res) => { projects = res })
```
```tsx
const { data: projects, loading } = useQuery(tracker.class.Project, { _id: { $in: ids } })
```

- Arguments are compared by value: write them inline.
- `if (space !== undefined) query.query(…) else query.unsubscribe()` → `useQuery(_class, space === undefined ? undefined : { space })`.
- Work done in the callback → compute it from `data` during render.
- The old result stays while a new one loads, as in Svelte. When old data must not be seen (another document), use `loading` or `key={id}`.
- Several queries that belong together → one hook `use-<name>.ts` of the feature.
- `limit`, `sort`, `lookup` stay as they are.
- There is no error state: the platform shows a failed request.

## Events [1,440 dispatch]

| Svelte | React |
| --- | --- |
| `dispatch('change', value)` | `onChange?.(value)`; for the main value of a control `onValueChange` |
| `dispatch('close', result)` | `onClose?.(result)` |
| `dispatch('changeContent')`, `dispatch('resize')` | nothing: the popup host follows the size |
| `on:click` without handler (forwards) | `onClick` prop, or `...props` |
| `on:click|stopPropagation` | `event.stopPropagation()` in the handler. First check that it is still needed |
| `on:keydown` on a div for a list or menu | `Command`, `DropdownMenu`, `Tabs`: they have the keys |
| `on:click` on a div | a `Button` with variant `ghost` or an `<a>` |
| `<svelte:window on:keydown>` [30] | `useEffect` with `addEventListener` and `{ signal }` |

A handler returns nothing. For an async function: `onClick={() => { void save() }}`, and `save` handles its errors.

## bind: [1,669]

```svelte
<EditBox bind:value={title} placeholder={tracker.string.IssueTitlePlaceholder} />
```
```tsx
<TextField value={title} onValueChange={setTitle} placeholder={tracker.string.IssueTitlePlaceholder} />
```

- `bind:value`, `bind:checked`, `bind:selected` → value and callback. Never both, a value from outside and a copy inside.
- `bind:this` [433] → `useRef`.
- `bind:clientWidth` → CSS, a container query (`@container`, `@md:flex`), or `useElementSize`.

## Slots [416]

```svelte
<Header><Breadcrumb … /><svelte:fragment slot="actions"><Button … /></svelte:fragment></Header>
```
```tsx
<PageHeader title={<Breadcrumbs … />} actions={<Button … />} />
```

- Default slot → `children`. Named slot → a prop with its name, type `ReactNode`.
- `let:item` [184] → a function: `renderItem: (item: T) => ReactNode`.
- `$$slots.header` → `header !== undefined`.
- Content of a fallback → default in the markup: `{icon ?? <IconAdd/>}`.

## Actions, use: [379]

| Svelte | React |
| --- | --- |
| `use:tooltip={{ label }}` [233] | `<Hint label={…}>…</Hint>`; icon-only button: `<IconButton label={…} icon={…}/>` |
| `use:tooltip={{ component, props }}` | `HoverCard` with `<HoverCardTrigger delay={10} render={<Button variant='link'/>}>`, so that Tab opens it too. Example: `features/devmodel/components/model-view.tsx` |
| `use:resizeObserver` [131] | mostly nothing: it told the popup its size. Otherwise CSS, then `useElementSize` |
| `use:lazyObserver` | `<Lazy>` |
| own action | a ref callback that returns its cleanup |

## Lifecycle [430]

| Svelte | React |
| --- | --- |
| `onMount(() => { …; return stop })` | `useEffect(() => { …; return stop }, [])` |
| `onDestroy(stop)` | the cleanup of the effect that started it |
| `onDestroy(store.subscribe(…))` | `useStore` |
| `onMount(() => input.focus())` | `autoFocus` |
| `afterUpdate` to scroll or measure [35] | `useLayoutEffect` with dependencies |
| `await tick()` [23] | nothing; to focus an element that appears: `autoFocus` on it |

Development mode runs effects twice. An effect with a complete cleanup does not notice.

## Context [39]

`getContext('theme')` → functions in `@/lib/theme`. `getFocusManager()` → nothing. Another one: a React context next to its provider, read with `use(Context)` in a hook.

## Markup

| Svelte | React |
| --- | --- |
| `{#if a}…{:else}…{/if}` | `{a ? … : …}`; more than two branches: early return or a small part |
| `{#if count}` | `{count > 0 && …}`: `0 && …` shows 0 |
| `{#each items as item (item._id)}` [766] | `items.map((item) => <Row key={item._id} …/>)`; the index as key only for a fixed list |
| `{#key id}` [84] | `key={id}` |
| `{@const x = …}` | a const before `return`, or a part of its own |
| `{#await promise}` [110] | a hook with `data`, `error`, `loading` |
| `{@html value}` | `<Html value={…}/>` |
| `<svelte:component this={X} {...props}/>` [86] | `<X {...props}/>`; by id: `<Component is={id} props={…}/>` |
| `<svelte:self>` [12] | the component calls itself |
| `class:selected`, `style:width` | `className={cn('…', selected && 'bg-selected')}`, `style={{ width }}` |

State of a control as an attribute, not only as a class: `aria-selected`, `aria-expanded`, `aria-pressed`, `disabled`. Style with `aria-pressed:bg-pressed`.

## Transitions [27]

`transition:slide` → `Collapsible`. `transition:fade` → `animate-in fade-in-0`. `animate:flip` [4] → leave out, unless a drag needs it.

## Popups [550]

```svelte
showPopup(SelectPopup, { value: items }, eventToHTMLElement(ev), (id) => { if (id !== undefined) select(id) })
```
```tsx
showPopup(SelectPopup, { value: items }, event.currentTarget, (id) => { if (id !== undefined) select(id) })
```

- Trigger in the same file: write `<SelectField …/>`, `<DropdownMenu>` or `<Popover>` instead.
- `export function canClose()` → `usePopupGuard`.
- `dispatch('fullsize')`, `dispatch('dock')` → `usePopup()`.
- Remove `createFocusManager`, `<FocusHandler>`, `focusIndex`, `registerFocus`: Tab order and focus trap are there.

## Styles [954]

`where.mjs` prints the tokens for the variables of the component. Global classes (`packages/theme/styles`) become utilities:

| Class | Tailwind |
| --- | --- |
| `flex-row-center` | `flex items-center` |
| `flex-between` | `flex items-center justify-between` |
| `flex-col`, `flex-grow`, `flex-no-shrink` | `flex flex-col`, `grow`, `shrink-0` |
| `flex-presenter` | `flex min-w-0 items-center` |
| `flex-gap-2` | `flex gap-2`; `flex-gap-1-5` → `gap-1.5` |
| `overflow-label` | `truncate` |
| `clear-mins` | `min-w-0 min-h-0` |
| `fs-title` | `text-base leading-5 font-medium text-caption select-none` |
| `content-dark-color`, `content-color`, `caption-color` | `text-muted-foreground`, `text-foreground`, `text-caption` |
| `antiTable`, `antiGrid` | `Table` from `ui/table` |
| `hulyComponent`, `hulyComponent-content__column` | `flex h-full flex-col`, `flex min-h-0 grow flex-col overflow-auto` |

A class you do not know: `grep -rn "\.the-class" packages/theme/styles`.

## Errors and loading

- A failed action inside a dialog: keep the dialog open, show `<StatusMessage>` or a `role='alert'` text, report with `Analytics.handleError`.
- Loading: the space stays, `Skeleton` or `<Loading/>` after a moment. Not a jump of the page.
- An empty page, table or popup says so with `Empty` from `ui/empty`, also when the original is blank. A small inline component stays empty.
