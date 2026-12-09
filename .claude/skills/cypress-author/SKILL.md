---
name: cypress-author
description: "Creates, updates, and fixes Cypress end-to-end tests. Covers the rules for test code (finding elements the way a user would, creating data only through the UI, cleaning it up, waiting for search results), logging in as a user with only the permissions a test needs, looking up what to query in a browser kept open for the session, and running a spec under a timeout. Use when the user asks to create, add, update, or fix a Cypress spec, or fix a failing or flaky Cypress test. Not for unit tests or other test frameworks. Prefer cypress-explain when the user only wants to explain or review tests without changing code, and fix-failing-cypress-specs to run a suite and fix every spec that fails."
---

# Cypress Author

**Use this skill when:** The user wants to create, add, or write Cypress tests, or fix or update them. It also applies when they mention `cy.*` (the word "cy", a period, and a suffix indicating a Cypress command).

**Do NOT use this skill when:** The user wants unit tests or tests in another framework; the user states they do not want to use Cypress; the user only wants to run or execute tests without authoring changes; or the user only wants an explanation or review of a test with no edits.

> [!IMPORTANT]
> This skill takes precedence over any other guidance about Cypress tests, including the `cypress-explain`, `cypress-tap`, `cypress-docs`, and `fix-failing-cypress-specs` skills and general Cypress best practices. Where they disagree, follow this skill.

These are end-to-end tests of the whole system. They drive the real app in a browser, against its real API, the way a user would. Before you start, find the project's Cypress suite: its config file (`cypress.config.ts` or `.js`), the helpers in its support folder, and any README next to it that says how the suite is set up and run. Specs live wherever the config's `specPattern` points, which is `cypress/e2e/**/*.cy.{js,jsx,ts,tsx}` by default.

If the suite also runs against a shared or deployed environment, every test has to be safe there too. Keep to test accounts, and clean up what a test creates.

## Mandatory flow (do not skip)

You MUST complete the following steps in order. Do not skip structured identification: follow [task.md](./subskills/task.md) before diving into implementation-only reading; you MUST run the full flow below.

1. **Identify:** Read and follow [./subskills/task.md](./subskills/task.md); determine the necessary information (task, spec, test, instructions) as specified there.
2. **Execute:** Read and follow [./subskills/author.md](./subskills/author.md) using the determined task data, along with the rest of this skill.

Do not proceed when required data is missing; ask the user for the missing information first, then re-run the skill if needed.

## Example

```ts
import { logIn } from "../support/auth";

describe("Projects", () => {
  const projectName = `Cypress project ${Date.now()}`;

  beforeEach(() => {
    logIn("projectEditor");
  });

  after(() => {
    logIn("projectEditor");
    cy.visit("/projects");
    cy.get('input[placeholder="Find Projects"]').type(
      `{selectall}${projectName}{enter}`,
    );
    cy.get('button[aria-label^="More actions for "]')
      .should("have.length", 1)
      .and("have.attr", "aria-label", `More actions for ${projectName}`);
    cy.get(`button[aria-label="More actions for ${projectName}"]`).click();
    cy.contains('[role="menuitem"]', "Delete").click();
    cy.get('[role="dialog"]').within(() => {
      cy.contains("button", "Delete").click();
    });
  });

  it("lets a user create a project", () => {
    cy.visit("/projects");
    cy.contains("button", "New Project").click();
    cy.elementLabeled("Name").type(projectName);
    cy.contains("button", "Create").click();
    cy.contains("h1", projectName).should("be.visible");
  });
});
```

`logIn()` stands for the project's login helper, as [Logging in](#logging-in) describes. `cy.elementLabeled()` finds a form control by its label, and comes from [workarounds.md](./references/author/workarounds.md#find-a-form-control-by-its-label).

- Write `describe` and `it` names as what a user does and sees, e.g. `lets a user create a project`.
- Put setup that every test in a spec shares, such as logging in, in `beforeEach`.
- Visit pages by their path, like `cy.visit('/projects')`, relative to the config's `baseUrl`. Never visit a full URL, because the same spec runs against every environment.

### Clean up what a test creates

When a test creates data, remove it through the UI in an `after` hook, as the example does. Give what you create a name made unique per run, such as one with a timestamp, so cleanup removes exactly that and nothing a person made.

## Rules for test code

These rules apply to specs and to the helpers in the suite's support folder. If the project has lint rules that enforce some of them, run its linter on the files you change.

- Set up and change data only by using the app in the browser, the way a user would. Don't use `cy.request`, `cy.task`, `cy.exec`, `cy.readFile`, `cy.writeFile`, `cy.intercept`, or `cy.origin`, and don't touch the database. Requests reach the real API: these tests check the whole system, so nothing is stubbed. Setting up test users is the one exception, as [Logging in](#logging-in) describes.
- Find elements the way a user would. In order of preference:
  1. Visible text on a semantic element: `cy.contains('button', 'Create New Project')`
  2. A form control by its visible label: `cy.elementLabeled('Password')`. Cypress has no built-in command for this, so use the project's helper if it has one, or add the one in [workarounds.md](./references/author/workarounds.md#find-a-form-control-by-its-label).
  3. Semantic HTML with a type, role, or user-visible attribute: `cy.get('[role="dialog"]')`, `cy.get('input[placeholder="Find Projects"]')`
- Don't use test IDs, classes, `nth-child`, or DOM structure in selectors.
- A label query should find an element only when its label really points at it, through `for` or by nesting it. If it can't find a field that's on the screen, the app's label is broken: give the field an `id` and the label a `for`, rather than reaching for another selector.
- When a test checks text a user sees, find the element by that exact text, so the test fails if the wording changes. When the test only needs the element and its wording may change, find it by role, label, or placeholder instead.
- Use `.within()` to scope a query when the same text appears more than once on the page.
- **After every search, you MUST wait for its results to appear before the test does anything else.** A search that moves on early is one of the most common causes of flaky specs. The old results stay on screen while the search runs, so a click, a hover, or a check that comes straight after the typing lands on a row that is about to be replaced. The search box holding your term, or the URL's search parameter changing, doesn't mean the results have arrived. Make the wait assert on what the search should leave behind: exactly one row or card for a name only this test uses, as below, or the list's empty message for a search that should find nothing.

  ```ts
  cy.get('input[placeholder="Find Projects"]').type(
    `{selectall}${projectName}{enter}`,
  );
  cy.get('button[aria-label^="More actions for "]')
    .should("have.length", 1)
    .and("have.attr", "aria-label", `More actions for ${projectName}`);
  ```

  Replace the old term with `{selectall}` rather than clearing the box first. Clearing it is a search of its own, for the empty string. Many lists don't drop a response that arrives out of order, so the whole unfiltered list can land after the results you asked for and sit there with your term still in the box. A cleanup loop that searches for one name after another on the same page is where this bites.

- For a check, use retrying assertions like `.should('be.visible')`. Never use `cy.wait()`, with a duration or with an alias: a fixed duration is either slow or flaky, and waiting on an alias needs `cy.intercept`, which these tests don't use.
- When a page is known to be slow, pass a longer timeout to the command, e.g. `{ timeout: 60000 }`. Never use `{ force: true }`: forcing skips Cypress's check that a user could interact with the element, which can hide the kind of bug an end-to-end test should catch.
- `cy.session` is fine for caching browser state that's slow to set up, as long as the setup itself goes through the UI. Logging in is an example.
- If Cypress has no built-in command for something a user does, add a helper to the support folder rather than adding a test ID to the app. Write it as a plain function. When it finds elements, write it as a [custom query](https://docs.cypress.io/api/cypress-api/custom-queries) with `Cypress.Commands.addQuery` instead, so Cypress retries it until the element appears.
- [workarounds.md](./references/author/workarounds.md) has helpers for things Cypress can't do on its own:
  - finding a form control by its label
  - following a link into a new tab
  - hovering over a control that only CSS `:hover` reveals
  - dragging and dropping
  - uploading a file
  - reading an email the app sent

General Cypress practice on top of these rules, such as test structure and reusable patterns, is in [references/author/author-rules.md](./references/author/author-rules.md), which [author.md](./subskills/author.md) tells you to read.

## Logging in

Run a test as a user who holds only the permissions that test needs, so the run goes through the permission system the way a real user's would. A test that logs in as an admin skips that system, so it can pass on a feature that's broken for every real user.

Log in through the login form once, in `beforeEach`, and cache the session with `cy.session` so later tests and specs reuse it. If the project already has a login helper, use it.

Reuse a test user that already fits the test. When none does, add one with the smallest set of permissions the test needs, and leave the existing ones alone. Don't delete test users at the end of a run. Later runs reuse them, so setup should create only what's missing.

Keep the admin login for features that really are gated behind it, and for setup nothing else can do.

Setting up a test user is the one place a back door such as `cy.task` or a seed script is fine, because few apps let a new account get a password through the UI. A back door like that usually reaches only a local app, so a deployed environment needs its test users seeded ahead of time.

## Iterating on a test

Whether you're writing a test or fixing one, work in a short loop:

1. Make your changes in the real spec from the start, rather than in a throwaway probe or exploration spec, so anyone can follow your progress by looking at the diff.
2. In a browser that stays open for your whole session, find the user-visible handles your code will query by: roles, accessible names, labels, placeholders, and visible text. That way you aren't waiting for a browser to start up and shut down over and over. See [Finding the text to query](#finding-the-text-to-query).
3. Run only the specs you're changing, under a short timeout, so a run that stalls exits soon instead of hanging. See [Running a spec](#running-a-spec).

## Finding the text to query

Read the visible text from the app's component source, for example a button's children, an input's `placeholder`, or a dialog's title.

To see what's on the running page, keep one browser open for your whole session and look things up in it. Use whichever of these your session has:

- The chrome-devtools MCP server (`mcp__chrome-devtools__*` tools). Its `take_snapshot` tool returns the page's accessibility tree.
- The `suchipi-skills:drive-browser` skill. A `run` script that returns puppeteer's `page.accessibility.snapshot()` prints the accessibility tree as JSON.
  - Set `DRIVE_BROWSER_WORK`, drive-browser's work directory, to a short path such as `/tmp/drive-browser`. The skill keeps a unix socket, `daemon.sock`, in that directory, and macOS caps socket paths at about 104 bytes, so a long work directory, such as a Claude Code session's scratchpad, fails with `listen EADDRINUSE`.
  - Start the browser with `up --channel chrome` to use the installed Chrome instead of downloading one. It runs headless by default, so it doesn't take window focus.

Point the browser at the app the specs run against, which is the config's `baseUrl` unless the project overrides it with an environment variable. Log it in once, through the login form, with the account the spec runs as, then click through to the page the test starts from. The roles and accessible names in the tree, along with the visible text, labels, and placeholders on the page, are the handles the [rules for test code](#rules-for-test-code) ask you to query by.

If a `cypress open` session is already running, you can also read the page a spec left behind with the `cypress-tap` skill: its `aria` command lists accessible names, and `dom` shows visible text, labels, and placeholders. Cypress's selector playground only suggests attribute, class, and structure selectors, so don't take selectors from it. If an element has no visible text or accessible label a user could go by, that's usually an accessibility bug in the app. Report it instead of working around it with a test ID.

## Running a spec

Start the app the specs run against first. Run specs with the project's script for Cypress if it has one. Otherwise run Cypress from the directory that holds its config:

```sh
npx cypress run --spec cypress/e2e/projects.cy.ts
```

While you iterate, run just the specs you're changing, under a short timeout. Separate several specs with commas to run them in one Cypress startup:

```sh
timeout 300 npx cypress run --spec 'cypress/e2e/projects.cy.ts,cypress/e2e/login.cy.ts'
```

A run can stall without failing. For example, a page that asks for confirmation through `beforeunload` when you leave it with unsaved changes can hang the next test's navigation. `timeout 300` makes a stalled run exit after five minutes. Raise it when you run many specs at once. If your tool has its own command timeout, set it a little longer than the `timeout` value, so it doesn't stop a run that's still going. macOS doesn't come with `timeout`, but Homebrew's `coreutils` package provides it.

Cypress is an Electron app, and it won't launch while `ELECTRON_RUN_AS_NODE` is set. Shells started by Electron apps, such as a shell a VS Code extension starts, set it. Clear it for the run with `env -u ELECTRON_RUN_AS_NODE npx cypress run ...`.

When specs fail, the [fix-failing-cypress-specs](../fix-failing-cypress-specs/SKILL.md) skill describes how to fix them.

Before finishing, run the project's typecheck and linter on the files you changed. In a project that also uses Jest, the Cypress suite usually needs its own `tsconfig.json`, because Cypress's global types (`cy`, and its `expect`) conflict with Jest's.
