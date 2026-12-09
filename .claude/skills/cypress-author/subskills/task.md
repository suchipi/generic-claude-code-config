# Cypress Task

Your goal is to identify the type of task the user wishes to perform with Cypress. Some of this information may have already been supplied in the conversation. Depending on the type of task you will need to acquire different supplemental information.

## Inputs

You will be supplied preceding conversation and context and will need to analyze, infer, and when necessary request information to determine the user's intended task and parameters of that task.

## Supported Tasks

- Fix or improve existing tests: `FIX`
- Update existing test to add/remove/modify behavior: `UPDATE`
- Create new test(s): `CREATE`

## Acquire Information

You need to acquire the following information to help inform your task. Some of this information may have been supplied in the conversation and other pieces may be evident from context and location.

- `spec`: The spec filepath
- `test`: A path to a specific test in that spec file (using the names of `describe` and `it` blocks) or a line number (optional)
- `instructions`: The task to accomplish

### Testing Type

This skill is written for E2E tests, which run against a whole app, local or deployed. They live wherever the Cypress config's `specPattern` points, `cypress/e2e/**/*.cy.{js,jsx,ts,tsx}` by default. If the user asks for a component test, stop and tell them this skill doesn't cover component tests.

## Handoff to author

When moving to [author.md](./author.md), pass a single coherent payload:

| Field          | Description                                     |
| -------------- | ----------------------------------------------- |
| `task`         | `FIX`, `UPDATE`, or `CREATE`                    |
| `spec`         | Spec filepath (or suggested path for new specs) |
| `test`         | Optional: `describe` / `it` path or line        |
| `instructions` | What to fix, change, or build                   |

Example (illustrative):

```json
{
  "task": "UPDATE",
  "spec": "cypress/e2e/login.cy.ts",
  "test": "Login / lets a user log in with an email and password",
  "instructions": "Assert the new error message copy for an empty password."
}
```

## Act

After determining the task being performed ensure the needed information has been provided. If the request is ambiguous (e.g. "fix my tests", "update the spec") ask which spec file or what problem to address before proceeding. If needed information has not been provided and cannot be reliably inferred from the conversation, stop and ask the user to supply it.
