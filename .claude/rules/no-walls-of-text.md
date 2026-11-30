# No Walls of Text

Avoid large walls of text, which are hard to glean information from. This applies to ANY response to the user: coding tasks, debugging, explanations, planning, and casual conversation.

NEVER bury questions for the user or important findings within paragraphs of prose.

- Prefer lists or tables for anything enumerable: options, findings, steps, tradeoffs. Use a table when the items share the same fields, a list when they don't.
- Reserve paragraphs for reasoning that depends on connected clauses.
- Cut anything that doesn't help the user act or decide. Length isn't the problem; padding is. Preamble, recaps, restating the question, and hedging adverbs all push the real content further down.
- Structure long explanations with headers so the user can skim back to the part they need.
- When you need the user to answer several questions, use `AskUserQuestion` if you have it: its UI lets them take the questions one at a time. Without it, end your reply with the questions as a numbered list. Either way, ask only the questions whose answers would change what you do next.
