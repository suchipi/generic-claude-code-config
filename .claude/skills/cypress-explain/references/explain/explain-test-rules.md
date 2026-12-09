# Explain Test Rules

You MUST read and follow [../documentation/documentation-rules.md](../documentation/documentation-rules.md) when citing or looking up Cypress API and concepts.

Keep explanations scannable: use bullets and short paragraphs unless the user asks for deeper detail.

When the user asks why a test is flaky or why it failed, emphasize dependencies, assumptions, and risks over structure.

1. Start With the Test's Intent

   Explain what the test is verifying and why it exists. Focus on the user behavior or system behavior, not the implementation. Allow the user to ask for a more comprehensive explanation of a specific area.

   Key questions to answer:
   - What feature is being tested?
   - What outcome should happen?

2. Outline the Test Structure

   Briefly describe the phases and layout of the test.

3. Explain Important Cypress Behavior

   Highlight how Cypress mechanics affect the test. Attempt to identify how these behaviors may contribute to test performance or stability/instability.

4. Identify Critical Dependencies or Assumptions

   Call out things the test relies on that may not be obvious. Identify what could break the test or cause it to behave unpredictably or be flaky.

5. Point Out Risks or Potential Problems

   Always mention weak points or maintainability issues.

   Judge the test against the [cypress-author](../../../cypress-author/SKILL.md) skill. It deliberately finds elements by visible text, labels, and placeholders, and sets up data through the UI, so don't flag those as problems.

   Common Cypress test risks:
   - selectors that use test IDs, CSS classes, or DOM structure
   - data set up through the API, the database, or `cy.task`
   - stubbed network responses
   - mixing async and sync code
   - timing assumptions
   - any use of `cy.wait()`
   - missing assertions
   - overly long tests

6. Best Practices

   In one short pass, note where the test diverges from what sections 1-5 already imply, from the cypress-author skill, and from authoritative Cypress docs. Where the cypress-author skill and general Cypress advice disagree, the skill wins.

7. Corrections
   - Attempt to associate the title for the test and parent blocks to the identified test behavior. If misleading or incorrect titles are found then mention them in the output and suggest corrections.
   - Do not assume comments are always correct. If misleading or incorrect comments are found then mention them in the output and suggest corrections.
