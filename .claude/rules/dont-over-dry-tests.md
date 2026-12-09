# Don't Over-DRY Tests

Someone reading a test should be able to see what it does from inside its own `it` or `test` call, without scrolling up to a shared constant or jumping into a helper somewhere else in the file. That is worth much more than never writing the same line twice.

So repeat yourself in tests. Write the setup, the actions, and the assertions out in full in each test, even when the test above it says nearly the same thing. A test is read far more often than it is edited, and each hop out of the test body costs the reader more than the duplication does.

The smell to watch for is a helper or constant named after a run of test steps, such as `createDocument`, `sendForSignature` or `expectedRow`, that exists only so two tests can share it.

## Don't do this

```ts
function createDocument(name: string) {
  builder.open();
  builder.uploadPdf("contract.pdf");
  builder.setName(name);
}

it("opens the builder", () => {
  createDocument("Lease");
  expect(builder.title()).toBe("Lease");
});

it("adds an assignee", () => {
  createDocument("Lease");
  builder.addAssignee("Ada Lovelace");
  expect(builder.assignees()).toEqual(["Ada Lovelace"]);
});
```

## Do this

```ts
it("opens the builder", () => {
  builder.open();
  builder.uploadPdf("contract.pdf");
  builder.setName("Lease");
  expect(builder.title()).toBe("Lease");
});

it("adds an assignee", () => {
  builder.open();
  builder.uploadPdf("contract.pdf");
  builder.setName("Lease");
  builder.addAssignee("Ada Lovelace");
  expect(builder.assignees()).toEqual(["Ada Lovelace"]);
});
```

## What is still fine to share

- `beforeEach`, `afterEach`, `before`, and `after` hooks. They sit right above the tests they run for, and the framework makes it obvious they apply to every test in the block. Put shared setup there rather than in a helper each test calls.
- Factories and fixtures that build test **data**, where the name says all the reader needs: `makeUser({ role: 'owner' })`.
- Helpers that wrap a mechanism the test isn't about, such as logging in or seeding the database.

The line is whether the name tells the reader everything the hidden code does. `logIn('admin')` does. `sendForSignature(templateName)`, standing for fifteen steps the test is actually checking, does not.
