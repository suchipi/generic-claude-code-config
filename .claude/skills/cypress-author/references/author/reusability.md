# Reusable Patterns

Consider extracting repeated or reusable content.

## Hooks

Prefer `before` and `beforeEach` hooks for required setup and configuration. Consider extracting existing test content into a shared hook if similar steps are needed in a new test.

Always prefer defining aliases in `beforeEach` over `before`. Code in `before` hooks is only run once, and between the tests Cypress removes all aliases, so subsequent tests may not have access to them.

## Repeated browser state

Cache a login with `cy.session`, as [Logging in](../../SKILL.md#logging-in) describes. Use `cy.session` the same way for other browser state that's set up repeatedly.

## Helpers

Always review the existing helpers in the suite's support folder and prefer using them when possible. Extract repeated or shared steps into new helpers there, written the way [the rules for test code](../../SKILL.md#rules-for-test-code) describe.
