#!/usr/bin/env python3
"""PreToolUse hook: notice newly-authored code comments and point at the comments-why-only rule.

Reads the hook payload on stdin, decides whether the tool call adds a code comment to a source
file, and if so emits additionalContext naming the comment lines it found. Silent otherwise.

Covers the ways agents actually author comments, measured over the session transcripts in
~/.claude/projects: Write/Edit/MultiEdit/NotebookEdit, and Bash — heredocs redirected into a
source file, python/node scripts (heredoc, -c, -e) that rewrite a file from string literals,
echo/printf redirects, and sed/perl in-place substitutions.
"""

import json
import os
import re
import sys

RULE_RELATIVE_PATHS = (
    os.path.join(".claude", "rules", "comments-why-only.md"),
    os.path.join(".cursor", "rules", "comments-why-only.mdc"),
)

SLASH = "slash"
HASH = "hash"
DASH = "dash"
HTML = "html"

EXTENSION_COMMENT_STYLES = {
    ".ts": {SLASH}, ".tsx": {SLASH}, ".mts": {SLASH}, ".cts": {SLASH},
    ".js": {SLASH}, ".jsx": {SLASH}, ".mjs": {SLASH}, ".cjs": {SLASH},
    ".java": {SLASH}, ".kt": {SLASH}, ".kts": {SLASH}, ".swift": {SLASH},
    ".c": {SLASH}, ".h": {SLASH}, ".cc": {SLASH}, ".cpp": {SLASH}, ".hpp": {SLASH},
    ".cs": {SLASH}, ".go": {SLASH}, ".rs": {SLASH}, ".scala": {SLASH}, ".dart": {SLASH},
    ".php": {SLASH, HASH}, ".css": {SLASH}, ".scss": {SLASH}, ".less": {SLASH},
    ".py": {HASH}, ".rb": {HASH}, ".sh": {HASH}, ".bash": {HASH}, ".zsh": {HASH},
    ".fish": {HASH}, ".pl": {HASH}, ".pm": {HASH}, ".r": {HASH}, ".tf": {HASH},
    ".yaml": {HASH}, ".yml": {HASH}, ".toml": {HASH}, ".ex": {HASH}, ".exs": {HASH},
    ".sql": {DASH, SLASH}, ".lua": {DASH}, ".hs": {DASH}, ".elm": {DASH},
    ".html": {HTML}, ".xml": {HTML},
    ".vue": {HTML, SLASH}, ".svelte": {HTML, SLASH}, ".astro": {HTML, SLASH},
}

CODE_EXTENSIONS = set(EXTENSION_COMMENT_STYLES)

# `// Private Functions`, `// Exports`, `// ----` — structural section markers, a convention in
# their own right rather than an explanation of anything.
BANNER_RULE = re.compile(r"^[-=*_~#/ \t]*$")
BANNER_TITLE = re.compile(r"^(?:[A-Z][\w-]*)(?:[ \t]+(?:[A-Z][\w-]*|and|or|&))*$")

COMMENT_MATCHERS = {
    # Not a URL (no leading ':' or '/'), and says something.
    SLASH: re.compile(r"(?<![:/\\])//[ \t]*[A-Za-z].|/\*[ \t\r\n]*[A-Za-z*]"),
    # Line-leading or space-preceded '#', never a shebang or a '#rrggbb'.
    HASH: re.compile(r"(?m)(?:^[ \t]*|(?<=[ \t]))#(?!!)[ \t]+[A-Za-z]"),
    DASH: re.compile(r"(?m)(?:^[ \t]*|(?<=[ \t]))--[ \t]+[A-Za-z]"),
    HTML: re.compile(r"<!--[ \t]*[A-Za-z]"),
}

PATH_TOKEN = re.compile(r"[\w./@~$-]*\.[A-Za-z0-9]{1,6}\b")

# Something in the command hands a payload to a file.
OPAQUE_WRITE = re.compile(
    r"""open\([^)]*,\s*['"][wax]|
        \.write_text\(|
        write(?:File)?Sync\(|
        appendFileSync\(|
        fs\.write|
        \bsed\b[^|;&]*\s-i|
        \bperl\b[^|;&]*\s-i|
        \bgit\s+apply\b|
        \bpatch\s+-p\d""",
    re.X,
)
REDIRECT_TARGET = re.compile(r">>?\s*['\"]?([\w./@~$-]+)")
TEE_TARGET = re.compile(r"\btee\s+(?:-a\s+)?['\"]?([\w./@~$-]+)")
INPLACE_TARGET = re.compile(r"\b(?:sed|perl)\b[^|;&\n]*?\s([\w./@~-]+\.[A-Za-z0-9]{1,6})(?:\s|$)")
DIFF_TARGET = re.compile(r"(?m)^\+\+\+ [ab]?/?(\S+)")

INTERPRETER = re.compile(r"\b(?:python3?|node|deno|bun|ruby|perl|php|osascript)\b")
# Heredocs that carry prose, not source.
PROSE_CONSUMER = re.compile(r"\b(?:git\s+commit|git\s+tag|gh\s+(?:pr|issue|release|api)|curl|mail|jq)\b")

HEREDOC = re.compile(r"<<-?\s*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1")

# Probes and one-off scripts: nothing anyone reads a year from now.
SCRATCH_MARKERS = ("/.tmp/", "/tmp/", "/scratchpad/", "/node_modules/",
                   "/.temp/", "/var/folders/", "/.cache/")
# Only where the repo root puts them: `<repo>/build` is output, `src/tools/build` is source.
SCRATCH_ROOT_DIRS = ("local", "build", "dist")


def find_rule_file(start_dir):
    directory = os.path.abspath(start_dir or os.getcwd())
    while True:
        for relative in RULE_RELATIVE_PATHS:
            candidate = os.path.join(directory, relative)
            if os.path.isfile(candidate):
                return candidate
        parent = os.path.dirname(directory)
        if parent == directory:
            break
        directory = parent
    global_rule = os.path.expanduser("~/.claude/rules/comments-why-only.md")
    return global_rule if os.path.isfile(global_rule) else None


def added_lines(new_text, old_text):
    old_lines = set(line.strip() for line in (old_text or "").splitlines())
    return "\n".join(line for line in new_text.splitlines() if line.strip() not in old_lines)


def is_scratch(path, project_dir):
    normalized = "/" + path.replace(os.sep, "/").strip("/") + "/"
    if any(marker in normalized for marker in SCRATCH_MARKERS):
        return True
    if not project_dir:
        return False
    root = os.path.abspath(project_dir)
    # Bash hands over paths as written, so a relative one is relative to the session, not to us.
    absolute = os.path.abspath(path if os.path.isabs(path) else os.path.join(root, path))
    return any(absolute.startswith(os.path.join(root, name) + os.sep)
               for name in SCRATCH_ROOT_DIRS)


def drop_carried_over(texts, window=2):
    """A comment repeated in a neighbouring literal is riding along a replace, not being written."""
    dropped = []
    for index, text in enumerate(texts):
        low = max(0, index - window)
        high = min(len(texts), index + window + 1)
        neighbours = "\n".join(texts[other] for other in range(low, high) if other != index)
        dropped.append(added_lines(text, neighbours))
    return dropped


def styles_for(paths):
    styles = set()
    for path in paths:
        styles |= EXTENSION_COMMENT_STYLES.get(os.path.splitext(path)[1].lower(), set())
    return styles


def comment_body(line):
    """The prose of a comment line, with its markers taken off."""
    body = line.strip()
    body = re.sub(r"^(?:<!--|/\*+|//+|--+|\{\s*/\*+|\*+|#+)", "", body)
    body = re.sub(r"(?:-->|\*+/\s*\}?|\*+/)$", "", body)
    return body.strip()


def is_banner(line):
    body = comment_body(line)
    if BANNER_RULE.match(line.strip()) or not body:
        return True
    return len(body.split()) <= 4 and bool(BANNER_TITLE.match(body))


def comment_lines(text, styles):
    """Comment lines in `text`, each carrying enough of its block to be readable."""
    lines = text.splitlines()
    found = []
    index = 0
    while index < len(lines):
        line = lines[index]
        index += 1
        if not line.strip():
            continue
        if not any(COMMENT_MATCHERS[style].search(line) for style in styles):
            continue
        excerpt = [line.strip()]
        # A block opener says nothing on its own; carry the lines that do.
        while (not comment_body(excerpt[-1]) or excerpt[-1].rstrip().endswith(("/**", "/*"))) \
                and index < len(lines) and len(excerpt) < 3:
            nxt = lines[index].strip()
            index += 1
            if not nxt:
                break
            excerpt.append(nxt)
            if nxt.endswith("*/"):
                break
        joined = " ".join(excerpt)
        if not is_banner(joined):
            found.append(joined)
    return found


def code_paths_in(text):
    return [token for token in PATH_TOKEN.findall(text)
            if os.path.splitext(token)[1].lower() in CODE_EXTENSIONS]


def split_heredocs(command):
    """Yield (consumer_line, body) for each heredoc, plus the command with bodies removed."""
    lines = command.split("\n")
    heredocs = []
    remainder = []
    index = 0
    while index < len(lines):
        line = lines[index]
        match = HEREDOC.search(line)
        remainder.append(line)
        index += 1
        if not match:
            continue
        delimiter = match.group(2)
        body = []
        while index < len(lines) and lines[index].strip() != delimiter:
            body.append(lines[index])
            index += 1
        index += 1  # step over the closing delimiter
        heredocs.append((line, "\n".join(body)))
    return heredocs, "\n".join(remainder)


def string_literals(text):
    """Every quoted literal in a script, so we read the source it embeds and not its own lines."""
    literals = []
    index = 0
    length = len(text)
    while index < length:
        char = text[index]
        if char in "\"'`":
            triple = text[index:index + 3]
            if triple in ('"""', "'''"):
                end = text.find(triple, index + 3)
                if end == -1:
                    break
                literals.append(text[index + 3:end])
                index = end + 3
                continue
            cursor = index + 1
            while cursor < length:
                if text[cursor] == "\\":
                    cursor += 2
                    continue
                if text[cursor] == char:
                    break
                if text[cursor] == "\n" and char != "`":
                    break
                cursor += 1
            literals.append(text[index + 1:cursor])
            index = cursor + 1
            continue
        index += 1
    return literals


def added_text_for_bash(command):
    """Return (candidate_texts, target_paths) for the parts of a command that reach a source file."""
    heredocs, remainder = split_heredocs(command)

    targets = []
    for match in REDIRECT_TARGET.finditer(command):
        targets.append(match.group(1))
    for match in TEE_TARGET.finditer(command):
        targets.append(match.group(1))
    for match in INPLACE_TARGET.finditer(command):
        targets.append(match.group(1))
    for match in DIFF_TARGET.finditer(command):
        targets.append(match.group(1))
    code_targets = [path for path in targets
                    if os.path.splitext(path)[1].lower() in CODE_EXTENSIONS]

    mentioned = code_paths_in(command)
    writes_opaquely = bool(OPAQUE_WRITE.search(command))

    if not code_targets and not (writes_opaquely and mentioned):
        return [], []

    candidates = []
    for consumer, body in heredocs:
        if PROSE_CONSUMER.search(consumer):
            continue
        written_to = [match.group(1) for match in REDIRECT_TARGET.finditer(consumer)]
        written_to += [match.group(1) for match in TEE_TARGET.finditer(consumer)]
        if written_to:
            if any(os.path.splitext(path)[1].lower() in CODE_EXTENSIONS for path in written_to):
                candidates.append(body)          # heredoc is the file
            continue
        if INTERPRETER.search(consumer):
            candidates.extend(string_literals(body))  # heredoc is a script writing the file
            continue
        candidates.extend(string_literals(body))

    candidates.extend(string_literals(remainder))
    return candidates, code_targets + mentioned


def existing_file_text(path):
    try:
        with open(path, "r", errors="replace") as handle:
            return handle.read()
    except OSError:
        return ""


def collect(tool_name, tool_input):
    """Return (texts_to_scan, paths_that_set_the_language)."""
    if tool_name == "Write":
        path = tool_input.get("file_path", "")
        content = tool_input.get("content", "")
        return [added_lines(content, existing_file_text(path))], [path]

    if tool_name == "Edit":
        path = tool_input.get("file_path", "")
        return [added_lines(tool_input.get("new_string", ""), tool_input.get("old_string", ""))], [path]

    if tool_name == "MultiEdit":
        path = tool_input.get("file_path", "")
        edits = tool_input.get("edits") or []
        return [added_lines(edit.get("new_string", ""), edit.get("old_string", ""))
                for edit in edits if isinstance(edit, dict)], [path]

    if tool_name == "NotebookEdit":
        path = tool_input.get("notebook_path", "")
        return [tool_input.get("new_source", "")], [path or "cell.py"]

    if tool_name == "Bash":
        texts, paths = added_text_for_bash(tool_input.get("command", ""))
        return drop_carried_over(texts), paths

    return [], []


def main():
    try:
        payload = json.load(sys.stdin)
    except (json.JSONDecodeError, ValueError):
        return

    tool_name = payload.get("tool_name", "")
    tool_input = payload.get("tool_input") or {}
    if not isinstance(tool_input, dict):
        return

    texts, paths = collect(tool_name, tool_input)
    texts = [text for text in texts if text and text.strip()]
    if not texts or not paths:
        return

    start_dir = payload.get("cwd") or os.environ.get("CLAUDE_PROJECT_DIR")
    if not start_dir:
        first_absolute = next((path for path in paths if os.path.isabs(path)), None)
        start_dir = os.path.dirname(first_absolute) if first_absolute else os.getcwd()

    paths = [path for path in paths if not is_scratch(path, start_dir)]
    styles = styles_for(paths)
    if not styles:
        return

    fresh = []
    for text in texts:
        for line in comment_lines(text, styles):
            if line not in fresh:
                fresh.append(line)
    if not fresh:
        return

    rule_file = find_rule_file(start_dir)
    if rule_file is None:
        return

    shown = [line if len(line) <= 160 else line[:157] + "..." for line in fresh[:6]]
    more = "" if len(fresh) <= 6 else f"\n  ...and {len(fresh) - 6} more"
    message = (
        "comments-why-only: this call looks like it authors "
        f"{len(fresh)} code comment{'' if len(fresh) == 1 else 's'}:\n  "
        + "\n  ".join(shown)
        + more
        + f"\n\nRe-read {rule_file} and apply its test to each one: name the durable constraint "
        "the comment records. If all you can say is what the code does, what you just changed, or "
        "how the current flow got here, delete it. Keep it only when it records a non-obvious why "
        "that better naming cannot fix — one tight line, still true a year from now. Doc comments "
        "on a published package's public API are the exception and should stay thorough. "
        "If a comment survives the test, proceed as planned; this is a reminder, not a block."
    )

    json.dump({
        "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "additionalContext": message,
        }
    }, sys.stdout)


if __name__ == "__main__":
    main()
