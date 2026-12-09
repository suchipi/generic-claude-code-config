import { execFileSync } from "child_process";
import { existsSync, readFileSync } from "fs";
import { join } from "path";

import {
  type Comment,
  commentsTouching,
  parseAddedLines,
  syntaxFor,
} from "./scan.mts";

const MAX_LINES_SHOWN = 12;

const git = (cwd: string, args: Array<string>): string =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });

const placeOf = (comment: Comment): string =>
  comment.startLine === comment.endLine
    ? `${comment.startLine}`
    : `${comment.startLine}-${comment.endLine}`;

const report = (file: string, comment: Comment) => {
  console.log("");
  console.log(`${file}:${placeOf(comment)}`);
  const lines = comment.text.split("\n").map((line) => line.trim());
  for (const line of lines.slice(0, MAX_LINES_SHOWN)) {
    console.log(`    ${line}`);
  }
  if (lines.length > MAX_LINES_SHOWN) {
    console.log(`    … ${lines.length - MAX_LINES_SHOWN} more lines`);
  }
};

const run = (): number => {
  const root = git(process.cwd(), ["rev-parse", "--show-toplevel"]).trim();
  const revision = process.argv[2] ?? "HEAD";

  const diff = git(root, [
    "diff",
    "--unified=0",
    "--no-color",
    "--no-ext-diff",
    revision,
    "--",
  ]);
  const changed = parseAddedLines(diff);
  const untracked = git(root, ["ls-files", "--others", "--exclude-standard"])
    .split("\n")
    .filter(Boolean);

  const found: Array<{ file: string; comment: Comment }> = [];
  for (const file of [...changed.keys(), ...untracked]) {
    const syntax = syntaxFor(file);
    const path = join(root, file);
    if (syntax === null || !existsSync(path)) {
      continue;
    }
    for (const comment of commentsTouching(
      readFileSync(path, "utf8"),
      syntax,
      changed.get(file) ?? "all",
    )) {
      found.push({ file, comment });
    }
  }
  found.sort(
    (left, right) =>
      left.file.localeCompare(right.file) ||
      left.comment.startLine - right.comment.startLine,
  );

  if (found.length === 0) {
    console.log(`No comments added or changed (against ${revision}).`);
    return 0;
  }

  console.log(
    `${found.length} comment${found.length === 1 ? "" : "s"} added or changed (against ${revision}):`,
  );
  for (const { file, comment } of found) {
    report(file, comment);
  }
  return 0;
};

process.exit(run());
