# Minimize Reader Load

Maintainability is the work a reader has to do to understand the code. Two things create that work, and they move independently, so guard both.

**Layers to trace.** How many hops sit between the question and the answer. Collapse a wrapper with one caller, an adapter with no second implementation, and any layer that repeats the same method names and arguments without changing the abstraction. A boundary earns its keep by hiding a decision; a layer that only forwards calls hides nothing.

**State to hold.** How much hidden or mutable context the reader has to keep in their head. Prefer returning over mutating, locals over fields, fields over module state, and module state over globals. Derive a value instead of keeping two copies in sync. Name an invariant once at the boundary rather than at every place that relies on it.

The reason to track both is that the usual fixes trade one against the other. Extracting a helper shortens a function and adds a layer; inlining it removes the layer and widens the scope the reader has to hold. A flat file with fifty globals is as hard to follow as a six-layer adapter stack. So before adding either a layer or a piece of state, ask whether it cuts reader load elsewhere by at least as much.

The test: can somebody new to the file answer "where does X come from?" and "what can change X?" in under thirty seconds? If not, cut layers or cut state.

This applies to code you are writing or already changing. It is not a reason to go refactor code you weren't asked to touch; [general-behavioral-guidelines.md](./general-behavioral-guidelines.md) still governs scope.
