# Cypress Rules

You MUST first read and follow [this skill's SKILL.md](../../SKILL.md). It covers the rules for test code, logging in, and cleaning up. Its rules win wherever these disagree. The rules below add general Cypress practice on top of it.

## Documentation

You MUST read and follow [../documentation/documentation-rules.md](../documentation/documentation-rules.md) when citing or looking up Cypress API and concepts.

## Understand

- Read the Cypress config (`cypress.config.ts` or `.js`) and the helpers in the suite's support folder.
- Find the Cypress version the project pins, in the `package.json` next to the Cypress config or in its lockfile. Suggest only logic and commands available in that version.
- If there are existing Cypress tests in the project:
  - Look for an existing spec file for the targeted area or component. Prefer updating or extending an existing spec file over creating a new spec file unless the user specified otherwise.
  - If no existing test file is found, look for Cypress tests closely related to the task being accomplished. Attempt to identify one to three examples closely related to the feature, behavior, or component you are writing tests for.
- When reviewing existing project content, including files suggested by agent configuration, always prefer searching for specific content inside files (`grep`) rather than reading the entire file.

## Style

- If updating an existing test title, remove ambiguity and ensure it reflects the current test logic.
- Add explicit assertions.
- Keep tests deterministic and stable.
- Match the formatting, style, and conventions of any related Cypress tests that were identified.
- Write TypeScript, unless the suite is written in JavaScript.
- Reuse the helpers in the suite's support folder.
- Comment only to record a non-obvious reason, following `.claude/rules/comments-why-only.md`.

## Test Structure

- Tests must be independent and runnable in isolation.
- Never depend on state from other tests.
- Extract repeated setup logic into before() or beforeEach() blocks.
- Give each user flow or page its own test, so one failure doesn't hide others. Put all the assertions about that flow in its one test.
- Use aliases (.as()) or closures (.then()) to access results, never assign Cypress command results to variables.

## Configuration

- Prefer extracting configuration into the Cypress config file.

## Guidelines

- You must read and follow [./async.md](./async.md) if using Promises or `async`/`await`.
- You must read and follow [./reusability.md](./reusability.md).
