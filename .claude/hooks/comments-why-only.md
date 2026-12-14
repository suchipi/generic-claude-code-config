# comments-why-only hook

A `PreToolUse` hook that notices when a tool call is about to author a code comment and reminds the agent to check it against the `comments-why-only` rule before moving on. It injects context; it never blocks a tool call.

## Files

| File | What it is |
| --- | --- |
| `.claude/hooks/comments-why-only.py` | The hook. Reads a hook payload on stdin, writes `additionalContext` JSON on stdout, or nothing at all. |
| `.claude/hooks/comments-why-only-eval.py` | Replays every tool call in `~/.claude/projects` through the detector and reports how often it would fire, with samples. Used to tune it. |
| `.claude/hooks/comments-why-only.md` | This document. |

Python 3 standard library only — no third-party packages, no network. Developed against the macOS system Python 3.9.

## Where it is wired up

In the project's `.claude/settings.json`, under `hooks.PreToolUse`:

```json
{
  "matcher": "Write|Edit|MultiEdit|NotebookEdit|Bash",
  "hooks": [
    {
      "type": "command",
      "command": "python3 \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/comments-why-only.py",
      "timeout": 10
    }
  ]
}
```

Being in project settings, it applies to sessions in that project. To run it in every project on a machine, copy the hook to `~/.claude/hooks/` and register it in `~/.claude/settings.json` with the command `python3 ~/.claude/hooks/comments-why-only.py`. Review or disable it from `/hooks` in any session.

## How it works

The hook receives `{tool_name, tool_input, cwd}` on stdin and runs five steps. Any step can end the run silently, which is the common case: across the whole local session history it fires on 7.5% of the calls it sees.

**1. Pull out the text this call is adding.** Each tool needs its own treatment, because only some of what a call contains is newly authored:

- `Write` — the content, minus every line already in the file on disk, so rewriting a file does not re-flag the comments it already had.
- `Edit` / `MultiEdit` — `new_string` minus the lines already in `old_string`, so a comment carried across an edit is not mistaken for a new one.
- `NotebookEdit` — `new_source`.
- `Bash` — see below.

**2. Decide which language's comment syntax applies**, from the extension of the file being written: `//` and `/* */` for the C family, `#` for Python/Ruby/shell/YAML, `--` for SQL and Lua, `<!-- -->` for HTML, plus the mixed cases (`.vue`, `.svelte`, `.php`, `.sql`). A file whose extension is not in the table ends the run — this is what keeps Markdown, JSON, commit messages and PR bodies out.

**3. Drop the paths that are not real code.** Two kinds. Anywhere in the path: `/tmp`, `.tmp/`, `.temp/`, `/var/folders/`, `scratchpad/`, `node_modules/`, `.cache/`. Only directly under the project root: `local/`, `build/`, `dist/` — anchored there because `<repo>/build` is output but `src/tools/build` is source, and a substring match cannot tell them apart. Relative paths are resolved against the session's `cwd`, since a Bash command hands them over as written.

**4. Find the comment lines, and drop the ones that are not worth a reminder.** A block opener carries the next line or two along with it, so the report says something rather than just `/**`. Section banners are dropped: a comment whose whole body is a rule of dashes, or is at most four Title Case words (`// Exports`, `// Private Functions`, `// Public Component`).

**5. Locate the rule and speak.** It walks up from `cwd` looking for `.claude/rules/comments-why-only.md` (or `.cursor/rules/comments-why-only.mdc`), falling back to `~/.claude/rules/comments-why-only.md`. If no rule file exists anywhere above the working directory, the hook stays silent — see "Which projects it fires in". Otherwise it emits `additionalContext` naming the comment lines it found (up to six) and restating the rule's test.

### Reading Bash commands

This is most of the work, and the reason the hook is not just a `Write` matcher. Over the 177 session transcripts on this machine, `Bash` carried more comment-authoring than `Write` and `Edit` combined. The shapes that actually occur:

- `python3 - <<'PY'` … `s.replace(old, new)` … `open(p, 'w').write(s)` — the single most common way files get edited here. The comment lives inside a Python string literal, never in the script's own lines.
- `cat > src/Thing.tsx <<'EOF'` — a whole file written straight through a heredoc.
- `node -e "…writeFileSync…"`, `echo`/`printf` redirects, `sed -i`, `perl -i`, `git apply`.

So the Bash path first asks whether the command writes to a source file at all — either a redirect, `tee`, `sed -i`/`perl -i` or a diff header naming a path with a code extension, or an opaque write (`open(…, 'w')`, `write_text(`, `writeFileSync(`) in a command that mentions one. If not, it ends there. That single gate is what makes `grep -rn "// TODO" src/foo.ts` silent.

Then it splits the command into heredocs and remainder, and decides what each heredoc *is*:

- fed to a redirect at a source file → the body **is** the file, so scan all of it;
- fed to `python3`, `node`, `ruby`, `perl` … → the body is a *script*, so scan only its **string literals**, never its own lines. A `#` comment in a throwaway edit script is not code anyone will read again;
- fed to `git commit`, `gh pr`, `curl`, `jq` → prose, skipped entirely.

## Design choices, and why

**It reminds, it does not block.** The rule has a judgement call at its centre — is there a durable *why* here? — which a regex cannot make. The hook's job is to put the question in front of the agent at the moment it is answerable, and the agent decides. `additionalContext` with no `permissionDecision` leaves the normal permission flow untouched.

**Everything was measured, not guessed.** The tool coverage, the comment syntaxes, the write mechanisms and every suppression rule came from replaying `~/.claude/projects` (177 transcripts, ~16k tool calls in the matched tools). Re-run `comments-why-only-eval.py` before and after any change rather than reasoning about what agents probably do.

**Section banners are protected, not flagged.** `// Exports` and friends are a house convention, not explanation, and the rule does not ask anyone to remove them. Nudging an agent toward deleting them would have made the hook worse than nothing. This is why the banner test is deliberately generous: at most four words, all Title Case.

**Carried-over comments are subtracted, per tool.** For `Edit`/`Write` this is a plain line diff. For Bash it is positional: in `s.replace(old, new)` the two literals sit next to each other, so a comment appearing in two literals within two positions of each other is riding along a replace rather than being written. That keeps the common Python-edit pattern quiet while still catching one comment inserted into two different files in a single command.

**Scratch paths are excluded.** A comment in `/tmp/probe.mjs` or `local/` will not be read a year from now, so the rule has nothing to say about it. Build output is matched at the repo root only, so that a source directory that happens to be named `build` or `dist` is still held to the rule.

**It is quiet by default at every ambiguity.** Malformed payload, unknown extension, no write target, no rule file: return without output. A hook that cries wolf gets ignored, and a `PreToolUse` hook that crashes is worse than one that says nothing.

**Cost.** About 28 ms per call, on every `Bash` call. Verified over 100 runs of a typical non-firing payload.

## Which projects it fires in

Only where a `comments-why-only` rule actually exists — searched upward from `cwd` as `.claude/rules/comments-why-only.md` or `.cursor/rules/comments-why-only.mdc`, then falling back to `~/.claude/rules/comments-why-only.md`. A reminder to follow a rule the project does not have would be noise.

To make it fire everywhere on a machine, put a copy of the rule at `~/.claude/rules/comments-why-only.md`. To find which repos currently carry it:

```sh
for d in ~/Code/*/; do [ -f "$d/.claude/rules/comments-why-only.md" ] && echo "$d"; done
```

## Installing it for every project on a machine

`sync.sh` installs the hook into one project. To install it in user settings instead, run these from the root of this repo. Copy the three files, then register the hook. Nothing else is needed — no packages, no build step.

**1. Copy the files.**

```sh
ssh HOST 'mkdir -p ~/.claude/hooks'
scp .claude/hooks/comments-why-only.py \
    .claude/hooks/comments-why-only-eval.py \
    .claude/hooks/comments-why-only.md \
    HOST:.claude/hooks/
```

**2. Register it in `~/.claude/settings.json` on that machine.** Merge, do not overwrite — the file holds the rest of the Claude Code settings. This adds the entry, or replaces it if an older copy is already there, so it is safe to re-run:

```sh
ssh HOST 'python3 - <<'"'"'PY'"'"'
import json, pathlib
p = pathlib.Path.home() / ".claude/settings.json"
settings = json.loads(p.read_text()) if p.exists() else {}
pre = settings.setdefault("hooks", {}).setdefault("PreToolUse", [])
pre[:] = [e for e in pre
          if not any("comments-why-only" in h.get("command", "") for h in e.get("hooks", []))]
pre.append({
    "matcher": "Write|Edit|MultiEdit|NotebookEdit|Bash",
    "hooks": [{"type": "command",
               "command": "python3 ~/.claude/hooks/comments-why-only.py",
               "timeout": 10}],
})
p.write_text(json.dumps(settings, indent=2) + "\n")
print("registered")
PY'
```

**3. Make sure a rule file is reachable**, or the hook will stay silent everywhere. Either the projects carry `.claude/rules/comments-why-only.md`, or install it globally:

```sh
scp .claude/rules/comments-why-only.md HOST:.claude/rules/
```

**4. Verify.** This feeds the hook a synthetic edit and should print the reminder:

```sh
ssh HOST 'python3 - <<'"'"'PY'"'"' | python3 ~/.claude/hooks/comments-why-only.py
import json, os
home = os.path.expanduser("~")
print(json.dumps({"cwd": home, "tool_name": "Edit", "tool_input": {
    "file_path": home + "/probe.ts",
    "old_string": "const a = 1;",
    "new_string": "// Reads hit the replica: lag can reach 2s.\nconst a = 1;"}}))
PY'
```

Empty output means one of: no rule file reachable from `cwd` (step 3), a `$HOME` that sits under a scratch path such as `/tmp` (step 3 of *How it works*), or `python3` missing. Nothing is written to disk by that check.

A session already running when the file changed may need `/hooks` opened once, or a restart, before the settings watcher picks the hook up.

## Tuning it

```sh
python3 .claude/hooks/comments-why-only-eval.py              # fire rate per tool, plus sample fires
python3 .claude/hooks/comments-why-only-eval.py --misses     # comment-bearing Bash writes it stayed quiet on
python3 .claude/hooks/comments-why-only-eval.py --samples 20
```

Baseline on 2026-09-01, over the local session history:

```
Write     178 /   397  (44.8%)
Edit      496 /  1681  (29.5%)
Bash      551 / 14168  ( 3.9%)
TOTAL    1225 / 16246  ( 7.5%)
```

The denominators climb as sessions accumulate, so compare the percentages rather than the counts.

Read the sample fires when a change moves those numbers. A rise in `Bash` usually means a new write mechanism is being read too eagerly; a fall usually means a heredoc shape stopped being recognised.
