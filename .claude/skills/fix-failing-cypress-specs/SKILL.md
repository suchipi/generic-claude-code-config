---
name: fix-failing-cypress-specs
description: Run a project's Cypress specs and fix the ones that fail, iterating against real Cypress runs until the specs pass or the app turns out to be broken, then report a verdict for each spec. Use when asked to fix failing, broken, or flaky Cypress tests, or to get a Cypress suite passing again.
---

# Fixing failing Cypress specs

Your job is to run the specs against a local app, fix every one that fails, and report a verdict for each.

Read the [cypress-author](../cypress-author/SKILL.md) skill first. It has the rules for Cypress test code, and it takes precedence over anything here.

## The most important rule

These tests exist to catch the app breaking. Change a test's code only when its intent still holds and the code no longer finds or checks the right thing. Never weaken an assertion, check something easier, or skip part of a test to make it pass. When the app really doesn't do what a test says, leave that test's code alone and report the spec as `app-broken`, so the failure stays visible.

## Before you start

- Fix specs only against a local app, because you debug with the local source and dev server. The specs run against the Cypress config's `baseUrl`, unless the project overrides it with an environment variable. If it points anywhere other than `localhost` or `127.0.0.1`, run the specs and report what failed, but don't change any code.
- Run `git status` and note which files already have changes, so that at the end you can tell your changes apart from them.

## Running specs

Run specs the way the cypress-author skill's [Running a spec](../cypress-author/SKILL.md#running-a-spec) section describes, wrapped in `timeout`, with commas between several specs so they share one Cypress startup. Raise the `timeout` value when you run the whole suite.

After each run, look in two places:

- Cypress's output, which lists every failing test with its error, and every spec that couldn't run at all.
- The screenshots folder, `cypress/screenshots` unless the config's `screenshotsFolder` says otherwise. It holds a screenshot of each failure, and you can view them. A new run can replace them, so look before you run Cypress again.

## Kinds of failure

- **A test that fails the same way every run.** Cypress's error names the command that failed, and the screenshot shows the page at that moment. Work out whether the app changed on purpose, such as a button that was renamed, or whether it's broken.
- **The same error across many specs.** The cause is likely a shared helper in the support folder, such as the login helper, or the app or its environment, rather than any one test.
- **A test that fails only some of the time.** If the test searches a list before the command that failed, first check that it waits for the search results, as the cypress-author skill's [rules for test code](../cypress-author/SKILL.md#rules-for-test-code) require. A search that moves on before its results arrive is one of the most common causes of flaky specs. The error then usually names a later command, such as a menu item that never appears or a dialog that lost what the test typed into it, because the results replaced the row the test was using.
- **A spec that couldn't run at all.** Cypress's output shows the error, usually a compile error in the spec or in a support file it imports.

When the app or its environment is broken rather than the test code, for example the API isn't responding, don't change the code to work around it. Report the spec as `app-broken` and describe what you saw.

## Workflow

1. Run the specs the user asked you to fix, or the whole suite if they didn't name any. Note which specs failed: those are the specs you report on. If none failed, say so and stop.
2. Read Cypress's output, the screenshot of each failure, and each failing spec.
3. Look across all the failures before fixing any one of them. When many specs fail the same way, such as the same error, the same page, or a shared helper like login, there's probably one cause. Find and fix it once rather than patching each spec separately.
4. For each failure, work out the cause. Investigate however you need to: search the app's component source for visible text, check `git log` to see whether the UI changed on purpose, or look at the screenshots. To see more of the page than a screenshot shows, such as what a click opens, look it up in a browser that stays open for your whole session, as the cypress-author skill's [Finding the text to query](../cypress-author/SKILL.md#finding-the-text-to-query) section describes, rather than starting a Cypress run for each question. If a `cypress open` session is running, the `cypress-tap` skill can also show the page at the command that failed.
5. Edit the specs, and the support helpers when the cause is in one. Work in the real files from the start, rather than trying code out in a separate probe spec, so the diff shows your progress.
6. Run the specs you changed and read the results. While you're iterating on one spec, run just that spec to keep each run short.
7. Repeat steps 4 to 6 until the specs pass, or until the remaining failures are the app's fault. If you're still guessing about a spec after about five runs of it, stop working on it and report it as `unclear` with what you learned.
8. Rerun the same specs as your first run, so a fix that breaks another spec shows up.

You may also edit other repo files temporarily to troubleshoot, as long as you undo those edits before you finish. Before you report, compare `git status` with what you noted at the start, and check that every change you're leaving is inside the Cypress suite, so a change to the app's own code can't slip through as part of a test fix.

Before you report, run the project's typecheck and linter on every file you changed. If you started a browser with the drive-browser skill, stop it with its `down` command, because it keeps running after you finish.

## Report

Finish by giving the user a verdict for every spec that failed in your first run:

- `fixed`: the spec passes with your changes. Say in a sentence or two what you wrote or changed and why.
- `app-broken`: one or more tests fail because the app doesn't do what they describe. Leave those tests' code as it was, and fix any others you can. Describe what you saw, for the person reading the test failure.
- `unclear`: you couldn't get the spec passing and can't tell whether the app or the code is at fault. Say what you learned and what you'd check next.

Then list the files you changed, and say whether the rerun in step 8 passed.
