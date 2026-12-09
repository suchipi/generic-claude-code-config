# Comments: Why-Only

**This rule overrides your instinct to comment. That instinct is wrong here - follow the rule even when it feels like under-documenting.**

Write zero comments by default. Names and structure carry the meaning, and a comment inflates the visual weight of its line, so commenting obvious code misdirects the reader.

Write a comment ONLY when it records a durable, non-obvious **why** that better naming cannot fix: a hidden constraint, a subtle invariant, a workaround for a specific bug, or the reason behind a surprising choice. Keep it to one tight line, and make it read true a year from now with this task forgotten.

Write it in the plainest words you would say out loud. Reaching for an obtuse synonym to keep a comment on one line is not acceptable - a long comment built from simple words is better than a short one the reader has to decode. Try to fit the comment on one line, but if it's not possible to do so in plain words, the comment may be two lines long.

## The test - apply to every comment before you write it

Name the constraint the comment records. If all you can say is what the code does, what you just changed, or how the current flow got here, delete it.

| Comment                                              | Verdict                                                          |
| ---------------------------------------------------- | ---------------------------------------------------------------- |
| `// loop over users`                                 | delete - restates the code                                       |
| `// now also handle archived docs`                   | delete - narrates your change; git blame covers it               |
| `// the first request arrives without a token`       | delete - task narration, stale by tomorrow                       |
| a docblock restating a name, its params, its returns | delete - the signature already says it                           |
| a paragraph explaining a block                       | rename or restructure until the block reads clearly              |
| a paragraph defending one line                       | delete - a long defense is evidence the line is wrong            |
| `// eslint-disable-next-line`, `@ts-ignore`          | look up the rule - if it catches real bugs, fix the code instead |
| `// :hover lapses while the menu is open`            | rewrite - say "stops matching"; plain beats short                |
| `// Reads hit the replica: primary lag can reach 2s` | keep - a constraint invisible in the code                        |

Comments that were already there are someone else's durable why: leave them unless your change made them wrong.

## Whose code is the surprise in?

Ask this about every comment that claims to record a why. Until you have, you don't know whether "better naming cannot fix" is actually true.

- **Our code.** A surprise in code we control is evidence the code is wrong, not evidence it needs explaining. Delete the comment and fix the symbol instead: rename it, extract it, split it, or give it a type that makes the behavior obvious.
- **Their code.** A surprise in a vendor API, a browser, a platform, a wire format, or Postgres is one we can't reshape, so prose is the only tool available. Keep it.

These also survive the test:

- A their-code surprise, as above.
- A link to an issue, RFC, or ticket recording a constraint the code can't express.
- Legal and license headers.
- `// prettier-ignore` and other formatter directives.

## Lint and type suppressions are comments

`eslint-disable`, `@ts-ignore`, `@ts-expect-error` and the rest get the same test. Look up what the rule actually catches. If it catches real bugs or protects correctness, the suppression goes and you fix what made it necessary. If the rule is style-only or wrong in this spot, it stays. If the project keeps a baseline file of existing lint errors rather than suppressing them inline, ask what made this one need its own suppression.

## A constraint belongs in a check, not a comment

Some comments exist to enforce something: "don't remove this await", "keep these two lists in the same order". A check enforces it and a comment doesn't, so name the cheapest check that would work: a type, an assertion, a test, or a lint rule. Adding it changes behavior, so propose it to the user first. Once something enforces the constraint, delete the comment.

## Auditing comments: use a fresh reader

Rereading your own comments is the weakest check available, because you still remember why each one felt necessary, so each one still looks earned. Hand the judging to the `comment-auditor` agent instead. It is read-only, it never saw your reasoning, and it judges what is in the file.

First run `node .claude/scripts/comments-added/index.mts` from the root of your worktree. It lists every comment your working tree adds or changes, each as `path:line` with the comment itself, and it compares against `HEAD` unless you name another revision. When it reports none, there is nothing to audit and you are done.

Otherwise spawn the auditor and paste that list into its prompt, so it spends its time judging the comments rather than hunting for them. Add the background it needs to judge them, and nothing wider. Then:

- **Rejecting a finding takes a fact. Restoring a comment takes proof.** Reject what is factually wrong: it misread the code, named a symbol that isn't there, or went outside the scope you gave it. Putting a comment back is a higher bar, because wanting it back is the bias the auditor exists to correct. Name the constraint it records and the case above under which it survives. If you can't, it stays deleted. The same bar covers the ones it deleted on doubt, which it lists apart for you.
- **Act on what it lists under Reshape.** A symbol named there is the point of the exercise. Make the smallest change that makes the behavior obvious without the prose: a rename, an extract, a narrower type, a dropped parameter. Never add a guard or a check to make a comment unnecessary, which hides a bug instead of fixing one (see [understand-before-fixing.md](./understand-before-fixing.md)). If one needs a change you aren't confident in, the comment still goes; report the reshape open so the work isn't lost.
- **Stay inside the scope.** Report a root cause that lies outside the files you were given instead of fixing it.
