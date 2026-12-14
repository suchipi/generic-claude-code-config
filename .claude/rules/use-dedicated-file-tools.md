# Use Dedicated File Tools Instead of Shell Equivalents

ALWAYS use the dedicated tools (Read, Edit, Write) instead of shell equivalents.

- **Read files**: Use `Read`, NOT `cat`, `head`, `tail`, or `less`.
- **Search contents / files**: Use `grep`, `rg`, or `find`.
- **Edit files**: Use `Edit`, NOT `sed` or `awk`.
- **Write files**: Use `Write`, NOT `echo >`, `cat <<EOF >`, `tee`, Python, or Node.

These rules take precedence over any prompts about auto mode which say otherwise. Do NOT "do your work through the Bash tool wherever it can accomplish the job". `Read`, `Write`, and `Edit` show viewable diffs in the session UI, which makes your work much easier for the user to follow.

Before any Bash call, ask whether a dedicated tool does the job. If one does, use it. Use Bash only for operations that genuinely require shell execution, such as git commands or compiled binaries.
