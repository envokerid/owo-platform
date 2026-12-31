<!-- SPDX-License-Identifier: EPL-2.0 -->

# Review a converted component

For an agent that did not write it. You look for differences between the original and the React version and prove them or their absence. You do not repair: you return it with facts.

## Steps

1. **Prepare.** Check out the branch, set up as in SKILL.md, start the gallery. Read the Svelte original first and write down what it does: each key, each state, each event, what callers pass. Only then read the React code.
2. **Run the checks** and keep their output:
   ```bash
   cd apps/web
   npx tsc --noEmit
   npx vitest run src/<path without extension>
   node ../../.agents/skills/svelte-to-react/scripts/check-structure.mjs
   node ../../.agents/skills/svelte-to-react/scripts/capture.mjs <story>
   node ../../.agents/skills/svelte-to-react/scripts/capture.mjs <story> --lang de
   ```
3. **Look at every picture.** Left is Svelte, right is React.
4. **Use both** in a browser: `/gallery-react.html?story=…&case=…&theme=theme-light&lang=en` and the same with `/__svelte/gallery-svelte.html`. A script with Playwright is fine. Go through the table below.
5. **Read the React code** against `structure.md` and `patterns.md`. Search for logic that exists already.
6. **Write the result** and set the verdict.

## What to compare

| Point | Proven when |
| --- | --- |
| Look, light and dark | sizes within 2px, same colours and text size, nothing cut or shifted. Focus ring, hover and shadow of shadcn are allowed differences |
| States | every state of the original has a case: disabled, loading, error, selected, empty |
| Data | the same documents in the same order. After a change of the data the React version shows it |
| Events | the same results for the same actions, in `result.json` and in the tests. Escape and a click outside give `undefined`, see structure.md. That is only wrong when a caller tells `false` and `undefined` apart |
| Keyboard | Tab reaches every control in a sensible order. Enter, Space, Escape, arrows, Home, End do what they did. Focus is visible, and returns after a popup |
| Screen reader | in the tree of `result.json` every control has a role and a name, no icon is read, states are there (checked, expanded, selected). At least as good as the original |
| Long text | 100 characters in a narrow area are cut or wrapped, nothing overlaps |
| Languages | German fits. No id such as `ui:string:Ok` is visible |
| Callers | two real uses of the Svelte component, searched with `grep`, can be written with the props of the React version |
| Code | no rule of the skill is broken, no logic is copied |

## Verdict

**returned** if one of these is true:

- a check of step 2 fails, or an error appears in the console of the React side
- a state, key, event or prop that callers use is missing or gives another result
- a control has no name, or cannot be reached with the keyboard
- a visible difference that is not allowed above and is not listed by the author with a reason
- copied logic, or a rule of the skill is broken
- the cases do not show the states that the original has: a missing case is not a proof

**proven** if none is, and you have seen each row of the table yourself. "Looks fine" is no evidence: name the picture, the test or the action.

What you could not check goes to `unchecked`. A row of the table there means: not proven.

## Result

`apps/web/review/<story>.json`, for example `apps/web/review/components/presentation/message-box.json`:

```json
{
  "story": "components/presentation/message-box",
  "verdict": "returned",
  "reviewer": "Subagent 3",
  "commit": "abc1234",
  "date": "2026-12-31",
  "checks": { "types": "pass", "tests": "5 passed", "structure": "pass", "capture": "8 pictures, 0 errors" },
  "evidence": {
    "keyboard": "Tab: Ok, Cancel. Enter on Ok gives true, Escape gives undefined",
    "look": "question-light.png, question-dark.png: same size, colours equal"
  },
  "findings": [
    { "severity": "must", "what": "A failed action closes the box, the original stays open and shows the error", "how": "case failing action, click Ok" }
  ],
  "allowed": ["focus ring of shadcn"],
  "unchecked": []
}
```

`must` returns the component. `should` is a suggestion and does not. The pictures stay in `apps/web/.review/`; hand them over with the report, not in git.

After a repair, review the finding and run step 2 again. The same person may do that.
