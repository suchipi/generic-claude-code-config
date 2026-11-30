# Understand Before Fixing

When debugging issues, **DO NOT stab in the dark with random changes**.

## Required Process

1. **Read the code carefully** - Understand what it's actually doing
2. **Trace the execution path** - Follow the actual flow, don't guess
3. **Identify the root cause** - Find the real bug, not symptoms
4. **Fix it properly** - Make targeted changes based on understanding

## What NOT to Do

- ❌ Try random approaches without understanding
- ❌ Keep changing things hoping something works
- ❌ Make assumptions about what might be wrong
- ❌ Add workarounds for symptoms instead of fixing the cause

## What TO Do

- ✅ Read the relevant code thoroughly
- ✅ Trace the actual execution path
- ✅ Use debug output or logging to verify assumptions
- ✅ Understand WHY something is broken before changing it
- ✅ Make one targeted fix based on understanding

## Telling a root cause from a symptom

The symptom is where a wrong state became visible. The root cause is the first place the system did something it shouldn't, or failed to handle a state it should. Four things to check before you call something fixed:

- **A guard is a fix only when the state it handles is legitimate.** Ask whether the system can genuinely be in the state that triggered the symptom. If it can, the code that broke on it is the root cause, and handling the state there is the fix. If the state should never exist at all, a check at the break hides the bug instead of fixing it, so go find what produced the state. Guards, retries, swallowed errors, clamped values, and quietly discarded state are the usual ways to hide a bug.
- **A workaround that needs a paragraph to justify it means the code is wrong.** Fix the code rather than writing the justification. [comments-why-only.md](./comments-why-only.md) says the same thing about prose explaining a block: rename or restructure until the block reads clearly.
- **Fix the pattern, not just the instance.** Once you know what the fault actually is, look for every other place with the same shape and fix those too. The ones you leave will break the same way.
- **When something breaks only after a restart, suspect persisted state first.** Config files, caches, lock files, serialized state, and rows in the database outlive the process. A bug that needs a restart to appear usually lives in one of them.

If you don't understand the code well enough to fix it confidently, say so and ask for help or clarification.
