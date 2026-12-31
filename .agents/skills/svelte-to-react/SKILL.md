---
name: svelte-to-react
description: Use when converting Svelte components of this app to React, writing any code in apps/web, deciding where a component, hook, logic, route, store, text, icon or test of the React app belongs, or reviewing a converted component against its Svelte original.
---

# From Svelte to React

The React app is `apps/web`: React 19, Vite 8, TypeScript strict, Tailwind 4, shadcn/ui on Base UI. It is built next to the Svelte app. The Svelte files stay as they are and stay in use until the end.

## The five ideas

1. **One place for everything.** `where.mjs` prints it. Do not choose a place or a name yourself.
2. **Existing TypeScript is used where it is.** Import it, never copy it. Only logic inside `.svelte` files moves.
3. **shadcn first.** Use a component of `components/ui`, then a composition in `components/shared`. Nothing imports Base UI, lucide or a CSS file directly.
4. **Converted components connect themselves.** When reused code imports `Foo.svelte`, the build puts the React version there, or a visible box with the path until it exists. There is no list to register in.
5. **It looks and behaves like the original.** Same colours, sizes, texts, keys and results. Allowed improvements: names for screen readers, visible focus, long text that is cut instead of overflowing, and a text where a whole page, table or popup would be empty. Nothing else: no redesign.

## Read before you write

| For | Read |
| --- | --- |
| Folders, names, imports, one right answer per kind of code | [references/structure.md](references/structure.md), always |
| Each Svelte pattern and its React version, with real examples | [references/patterns.md](references/patterns.md), always |
| What replaces a component of `packages/ui` | [references/mapping-ui.md](references/mapping-ui.md), the rows you use |
| The same for `presentation`, `theme`, `panel`, `kanban`, `hls` | [references/mapping-presentation.md](references/mapping-presentation.md) |
| Stories, tests, demo data | [references/stories-and-tests.md](references/stories-and-tests.md), before the first story |
| Reviewing a component you did not write | [references/review.md](references/review.md) |

## Set up a checkout

```bash
nvm use                                                    # Node 24
node common/scripts/install-run-rush.js install            # 1.5 minutes; errors about Puppeteer are harmless
node common/scripts/install-run-rush.js validate --to @hcengineering/prod --to @hcengineering/model-all   # 2 minutes
cd apps/web && node scripts/gallery.mjs 5180               # uses this port and the next one
```

After pulling changes of `package.json` or `rush.json`: install again. `capture.mjs` needs a Chromium: `npx playwright install chromium`, or `CHROMIUM_PATH` with one that exists.

## Convert one component

1. **Ask where it goes.** `node .agents/skills/svelte-to-react/scripts/where.mjs <file.svelte>` lists the target files, every part of the component with its place, the React version of each child, and the colour tokens. Follow the kind:
   - `primitive`: write no component. Add a story and, when the shadcn file misses a variant, add it there.
   - `merged`: extend the named file, add its cases to that story.
   - `native`, `drop`: nothing to write.
2. **Read the original completely**, with its styles in `packages/theme/styles` and two or three places that use it. Search with `grep -rn "<Name" plugins packages --include=*.svelte`. Note what it does on each key, when empty, with long text, while loading and after an error. Props that no caller sets are dropped.
3. **Check the children** that are `missing`:
   - In the same feature or work package and small: convert it first, with its own story and test.
   - Needed for the main use of your component: do your component later, after that package has arrived.
   - Needed for one case only: `const HtmlViewer = notConverted('<path of the original>')` from `@/platform/not-converted`, with the props of the future component. List it in your report. `where.mjs --open` finds these places and says when to replace them by an import.
   - `Hint`, `IconButton` or `Loading` missing: use `ui/tooltip`, `ui/button`, `ui/spinner` in their place.
4. **Move the logic first.** Functions that `where.mjs` calls `logic` go to `lib/` with a test. Look for an existing function before writing one.
5. **Write the component.** Order in the file: licence, imports, props interface, constants, component. One exported component per file.
6. **Write the story**: one case for each state you noted in step 2. Then compare: `node .agents/skills/svelte-to-react/scripts/capture.mjs <story>` and look at every picture.
7. **Write the test** for behaviour, keys and names.
8. **Run the checks** below.

## Done means

- [ ] `npx tsc --noEmit`, `npx vitest run <your files>` and `node .agents/skills/svelte-to-react/scripts/check-structure.mjs` pass.
- [ ] `capture.mjs` ends without an error, and you looked at every picture in light and dark.
- [ ] Every prop and event that a caller uses has its place in the React version, or the report says why not.
- [ ] All keys of the original work. Every control has a name, and Tab reaches it.
- [ ] Long text, no data and, where the original has them, loading and an error look right. `useQuery` has no error: the platform shows it.
- [ ] `where.mjs <file>` says `converted`.

A component is `proven` only after a review by someone else.

## Forbidden

- A second way to do something that `structure.md` answers: another state library, router, icon set, class helper or date library.
- Copies of functions that exist in `packages` or `plugins`.
- Fixed colours, Tailwind palette colours, `var(--theme-…)`, CSS files, CSS modules, `!important`.
- `any`, `@ts-ignore`, a type assertion that hides a real mismatch.
- Text that is not translated, also in `aria-label` and `placeholder`.
- `useEffect` to compute a value or to answer an event.
- Index files and re-exports.
- Changes to `.svelte` files, to `packages/theme`, to `package.json`, to the lockfile or to a file of another work package. Say in the report what you need.
- Running the formatter.

## Report

List per component: target, dropped props with the reason, differences to the original that you kept on purpose, new tokens or variants, and what you could not check. If the skill made you guess, say where: that is a bug in the skill.
