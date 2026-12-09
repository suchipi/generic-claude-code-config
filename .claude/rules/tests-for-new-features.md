# New Features Need Tests

Every feature lands with tests for it, in the same PR. Point it out when you notice a feature without them.

When the project has a Cypress suite, prefer a Cypress browser test over a unit test: it drives the real app end to end, so a passing run says more about whether the feature works than a unit test of its parts does. The `cypress-author` skill covers how to write one.

Unit tests are still right for behavior a browser test can't reach, or can only reach awkwardly, such as the edge cases of a pure function or an error path behind the API. Write those alongside the Cypress test rather than instead of it.
