# Don't Over-DRY

Prefer repeating a short expression inline at each call site over pulling it into a helper. Reading an inline expression is often less cognitive load than jumping to a helper to see what it does, so only extract a helper when the repeated code is long or complex enough that naming it makes the call sites clearer. For tests, see [dont-over-dry-tests.md](./dont-over-dry-tests.md).
