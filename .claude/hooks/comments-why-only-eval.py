#!/usr/bin/env python3
"""Replay every tool call in ~/.claude/projects through the comments-why-only detector.

The detector is tuned against what agents on this machine actually do, so retune it by editing
comments-why-only.py and re-running this: it reports how often the hook would fire per tool and
prints sample fires to eyeball. `--misses` instead samples comment-bearing writes it stayed
quiet on, for checking recall.

    python3 .claude/hooks/comments-why-only-eval.py [--misses] [--samples N]
"""

import argparse
import collections
import importlib.util
import json
import os
import random
import re

HOOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "comments-why-only.py")
ROOT = os.path.expanduser("~/.claude/projects")
TOOLS = ("Write", "Edit", "MultiEdit", "NotebookEdit", "Bash")

spec = importlib.util.spec_from_file_location("cwo", HOOK)
detector = importlib.util.module_from_spec(spec)
spec.loader.exec_module(detector)
# Replaying history: the files these calls wrote have moved on since.
detector.existing_file_text = lambda path: ""

# Deliberately loose, to catch what the real detector passes over.
ORACLE_COMMENT = re.compile(r"(^|\s)//[ \t]*[A-Za-z]|/\*\*|\{\s*/\*", re.M)
ORACLE_WRITE = re.compile(r"open\([^)]*['\"][wax]|write_text|writeFileSync|<<-?\s*['\"]?\w+|>>?\s*[\w./~$-]+|sed\s+-i")


def fires(tool_name, tool_input, cwd):
    texts, paths = detector.collect(tool_name, tool_input)
    texts = [text for text in texts if text and text.strip()]
    if not texts or not paths:
        return None
    paths = [path for path in paths if not detector.is_scratch(path, cwd)]
    styles = detector.styles_for(paths)
    if not styles:
        return None
    hits = []
    for text in texts:
        for line in detector.comment_lines(text, styles):
            if line not in hits:
                hits.append(line)
    return hits or None


def tool_calls():
    for directory, _, files in os.walk(ROOT):
        for name in files:
            if not name.endswith(".jsonl"):
                continue
            with open(os.path.join(directory, name), errors="replace") as handle:
                for line in handle:
                    if '"tool_use"' not in line:
                        continue
                    try:
                        record = json.loads(line)
                    except (json.JSONDecodeError, ValueError):
                        continue
                    content = (record.get("message") or {}).get("content")
                    if not isinstance(content, list):
                        continue
                    for block in content:
                        if not isinstance(block, dict) or block.get("type") != "tool_use":
                            continue
                        if block.get("name") not in TOOLS:
                            continue
                        tool_input = block.get("input") or {}
                        if isinstance(tool_input, dict):
                            yield block["name"], tool_input, record.get("cwd") or ""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--misses", action="store_true",
                        help="sample comment-bearing writes the detector stayed quiet on")
    parser.add_argument("--samples", type=int, default=8)
    args = parser.parse_args()

    total = collections.Counter()
    fired = collections.Counter()
    examples = collections.defaultdict(list)
    misses = []

    for tool_name, tool_input, cwd in tool_calls():
        total[tool_name] += 1
        hits = fires(tool_name, tool_input, cwd)
        if hits:
            fired[tool_name] += 1
            if len(examples[tool_name]) < 500:
                examples[tool_name].append((hits, tool_input))
        elif args.misses and tool_name == "Bash":
            command = tool_input.get("command", "")
            if (ORACLE_COMMENT.search(command) and ORACLE_WRITE.search(command)
                    and detector.code_paths_in(command)):
                misses.append(command)

    print("=== fire rate ===")
    for tool_name in TOOLS:
        if total[tool_name]:
            share = 100 * fired[tool_name] / total[tool_name]
            print(f"{tool_name:14s} {fired[tool_name]:6d} / {total[tool_name]:6d}  ({share:.1f}%)")
    if sum(total.values()):
        share = 100 * sum(fired.values()) / sum(total.values())
        print(f"{'TOTAL':14s} {sum(fired.values()):6d} / {sum(total.values()):6d}  ({share:.1f}%)")

    random.seed(23)
    if args.misses:
        print(f"\n=== {len(misses)} quiet-but-comment-bearing Bash writes ===")
        for command in random.sample(misses, min(args.samples, len(misses))):
            print("\n" + "-" * 70)
            print(command[:600])
        return

    for tool_name in TOOLS:
        if not examples[tool_name]:
            continue
        print(f"\n=== {tool_name}: {min(args.samples, len(examples[tool_name]))} sample fires ===")
        for hits, tool_input in random.sample(examples[tool_name],
                                              min(args.samples, len(examples[tool_name]))):
            key = "command" if tool_name == "Bash" else "file_path"
            print("\n- " + str(tool_input.get(key, ""))[:110].replace("\n", " "))
            for hit in hits[:3]:
                print("   * " + hit[:145])


if __name__ == "__main__":
    main()
