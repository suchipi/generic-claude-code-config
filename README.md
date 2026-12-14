# generic-claude-code-config

A reusable starting point for [Claude Code](https://docs.claude.com/en/docs/claude-code/overview) configuration, extracted from [suchipi/quickjs](https://github.com/suchipi/quickjs). Drop the `.claude/` directory into a repo to get a curated set of behavioral rules, skills for Cypress end-to-end tests, and a narrow permissions allowlist.

## Usage

Copy the `.claude/` directory into the root of your project:

```sh
git clone https://github.com/suchipi/generic-claude-code-config.git
cp -R generic-claude-code-config/.claude /path/to/your/repo/
```

Commit it alongside your code so Claude picks it up on every session. Edit or remove individual rules in [.claude/rules/](.claude/rules/) to fit the project.

## What's inside

### [.claude/settings.json](.claude/settings.json)

A narrow permissions allowlist - read-only shell commands and read-only git commands are pre-approved so Claude doesn't block on permission prompts during routine exploration. Anything that mutates state (git commits, file writes via shell, etc.) still requires explicit approval.

Also registers `/tmp` and `/private/tmp` as additional working directories.

### [.claude/rules/](.claude/rules/)

Behavioral rules loaded into every session. Each rule is a Markdown file with optional YAML frontmatter specifying which paths it applies to (see [claude-rules-conventions.md](.claude/rules/claude-rules-conventions.md)).

| Rule                                                                                                   | Purpose                                                                                                                  |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| [general-behavioral-guidelines.md](.claude/rules/general-behavioral-guidelines.md)                     | Karpathy-style guidelines: think before coding, keep it simple, make surgical changes, define success criteria.          |
| [no-assumptions-in-answers.md](.claude/rules/no-assumptions-in-answers.md)                             | Direct questions require verified answers with cited sources - no guessing.                                              |
| [no-walls-of-text.md](.claude/rules/no-walls-of-text.md)                                               | Structure responses as lists or tables; no burying findings or questions in prose.                                       |
| [understand-before-fixing.md](.claude/rules/understand-before-fixing.md)                               | Read and trace the code before attempting fixes; no random stabs.                                                        |
| [persist-long-running-command-output.md](.claude/rules/persist-long-running-command-output.md)         | Avoid having to re-run long-running commands by saving their output to a file.                                           |
| [comments-why-only.md](.claude/rules/comments-why-only.md)                                             | Be sparing with code comments; default to none unless the _why_ is non-obvious. Thorough docs on public APIs are exempt. |
| [comment-clarity.md](.claude/rules/comment-clarity.md)                                                 | Write code comments which contain enough context for future readers to understand them.                                  |
| [minimize-reader-load.md](.claude/rules/minimize-reader-load.md)                                       | Keep code easy to follow by limiting both the layers a reader traces and the state they hold.                            |
| [dont-over-dry-tests.md](.claude/rules/dont-over-dry-tests.md)                                         | Write each test's steps out in full instead of hiding them in shared helpers or constants.                               |
| [tests-for-new-features.md](.claude/rules/tests-for-new-features.md)                                   | Every feature lands with tests, preferring a Cypress test when the project has a Cypress suite.                          |
| [before-committing.md](.claude/rules/before-committing.md)                                             | Check code comments against comments-why-only.md before committing.                                                      |
| [no-self-modification.md](.claude/rules/no-self-modification.md)                                       | No editing `CLAUDE.md`, `.claude/rules/`, or `.claude/settings*.json` without explicit user approval.                    |
| [claude-rules-conventions.md](.claude/rules/claude-rules-conventions.md)                               | The format convention for rule files themselves.                                                                         |
| [keep-rules-terse.md](.claude/rules/keep-rules-terse.md)                                               | Rule files stay short: their tokens cost every session, and a wordy rule dilutes the others.                             |
| [write-like-a-human.md](.claude/rules/write-like-a-human.md)                                           | A growing table of AI-prose tells to avoid, with what to write instead.                                                  |
| [apply-writing-skills.md](.claude/rules/apply-writing-skills.md)                                       | Apply the deslop and writing-rules skills to everything Claude writes, including chat replies.                           |
| [direct-instructions-take-priority.md](.claude/rules/direct-instructions-take-priority.md)             | An instruction the user types directly wins over any rule, skill, or memory.                                             |
| [no-feedback-memories-without-permission.md](.claude/rules/no-feedback-memories-without-permission.md) | Ask before writing a feedback memory, and say what it would contain.                                                     |
| [markdown-no-hard-wrap.md](.claude/rules/markdown-no-hard-wrap.md)                                     | Write each Markdown paragraph and list item as a single line.                                                            |
| [dont-over-dry.md](.claude/rules/dont-over-dry.md)                                                     | Repeat a short expression inline instead of extracting a helper for it.                                                  |
| [ai-authored-pr-disclosure.md](.claude/rules/ai-authored-pr-disclosure.md)                             | Start the description of an AI-authored PR with a disclosure blockquote.                                                 |
| [no-claude-code-pr-footer.md](.claude/rules/no-claude-code-pr-footer.md)                               | Leave the "Generated with Claude Code" line out of PR descriptions.                                                      |
| [use-dedicated-file-tools.md](.claude/rules/use-dedicated-file-tools.md)                               | Use Read, Edit, and Write instead of `cat`, `sed`, and heredocs, so the user sees diffs.                                 |

### [.claude/skills/](.claude/skills/)

Skills Claude loads when a task calls for them. Most cover Cypress end-to-end tests that drive the real app the way a user would: they find elements by visible text and labels, create data only through the UI, and stub nothing. The other two hold the catalogs of AI writing patterns that [apply-writing-skills.md](.claude/rules/apply-writing-skills.md) points at.

| Skill                                                                          | Purpose                                                                                                                                                            |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [cypress-author](.claude/skills/cypress-author/SKILL.md)                       | Write, update, and fix Cypress specs, with the rules for test code, logging in, and running a spec.                                                                |
| [cypress-explain](.claude/skills/cypress-explain/SKILL.md)                     | Explain or review a Cypress test, or answer a question about Cypress, without changing code.                                                                       |
| [cypress-docs](.claude/skills/cypress-docs/SKILL.md)                           | Look up Cypress facts in the official docs, preferring their LLM-friendly Markdown pages.                                                                          |
| [cypress-tap](.claude/skills/cypress-tap/SKILL.md)                             | Drive a running `cypress open` session with `cypress tap` to run specs and read results and the app under test.                                                    |
| [fix-failing-cypress-specs](.claude/skills/fix-failing-cypress-specs/SKILL.md) | Run a Cypress suite, fix the specs that fail, and report a verdict for each.                                                                                       |
| [deslop](.claude/skills/deslop/SKILL.md)                                       | Remove AI writing patterns from prose, with reference catalogs of phrases, structures, and tropes. MIT licensed, see its [LICENSE](.claude/skills/deslop/LICENSE). |
| [writing-rules](.claude/skills/writing-rules/SKILL.md)                         | Behaviours and tropes to avoid when generating prose. CC BY 4.0, from [tropes.fyi](https://tropes.fyi).                                                            |

### [.claude/hooks/](.claude/hooks/)

A `PreToolUse` hook, registered in [settings.json](.claude/settings.json), that notices when a tool call is about to add a code comment and reminds Claude to check it against [comments-why-only.md](.claude/rules/comments-why-only.md). It never blocks a tool call. It needs `python3` and nothing else. [comments-why-only.md](.claude/hooks/comments-why-only.md) explains how it works and how to tune it.

### [.claude/scripts/comments-added/](.claude/scripts/comments-added/)

Lists every comment the working tree adds or changes, as `path:line` with the comment's text, so the [comment-auditor](.claude/agents/comment-auditor.md) agent can judge them against [comments-why-only.md](.claude/rules/comments-why-only.md). Run it from the repo root, optionally naming a revision to compare against (`HEAD` by default):

```sh
node .claude/scripts/comments-added/index.mts [<revision>]
```

It has no dependencies, but needs Node 22.18 or newer, which runs TypeScript files directly. Run its tests with `node --test .claude/scripts/comments-added/scan.test.mts`.

## Philosophy

The rules bias toward **caution over speed**: fewer unnecessary changes, fewer rewrites from overcomplication, and clarifying questions before mistakes. The permissions allowlist follows the same principle - Claude can explore freely but has to ask before mutating anything.

## License

MIT
