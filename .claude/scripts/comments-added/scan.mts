type StringRule = {
  quote: string;
  escape: "backslash" | "double" | "none";
  multiline: boolean;
  interpolation?: true;
};

type Syntax = {
  lineComments: Array<string>;
  blockComment: { open: string; close: string } | null;
  strings: Array<StringRule>;
  regexLiterals?: true;
  rawData?: { opens: RegExp; closes: string };
  taggedTemplates?: Record<string, Syntax>;
};

type Comment = {
  startLine: number;
  endLine: number;
  text: string;
};

type Placed = Comment & { kind: "line" | "block"; ownsLine: boolean };

type Frame =
  | { kind: "code"; syntax: Syntax; braces: number }
  | {
      kind: "quoted";
      rule: StringRule;
      outer: Syntax;
      contents: Syntax | null;
    };

const backslashBacktick: StringRule = {
  quote: "`",
  escape: "backslash",
  multiline: true,
  interpolation: true,
};
const backslashSingle: StringRule = {
  quote: "'",
  escape: "backslash",
  multiline: false,
};
const backslashDouble: StringRule = {
  quote: '"',
  escape: "backslash",
  multiline: false,
};
const doubledSingle: StringRule = {
  quote: "'",
  escape: "double",
  multiline: true,
};
const doubledDouble: StringRule = {
  quote: '"',
  escape: "double",
  multiline: true,
};
const literalSingle: StringRule = {
  quote: "'",
  escape: "none",
  multiline: true,
};
const tripleSingle: StringRule = {
  quote: "'''",
  escape: "backslash",
  multiline: true,
};
const tripleDouble: StringRule = {
  quote: '"""',
  escape: "backslash",
  multiline: true,
};

const slashStar = { open: "/*", close: "*/" };

// Postgres COPY rows are raw data, so an apostrophe in one does not open a string.
const sql: Syntax = {
  lineComments: ["--"],
  blockComment: slashStar,
  strings: [doubledSingle, doubledDouble],
  rawData: { opens: /^COPY\b.*\bFROM stdin;\s*$/i, closes: "\n\\." },
};

const javascript: Syntax = {
  lineComments: ["//"],
  blockComment: slashStar,
  strings: [backslashBacktick, backslashSingle, backslashDouble],
  regexLiterals: true,
  taggedTemplates: { sql },
};

const shell: Syntax = {
  lineComments: ["#"],
  blockComment: null,
  strings: [literalSingle, backslashDouble],
};

const yaml: Syntax = {
  lineComments: ["#"],
  blockComment: null,
  strings: [doubledSingle, backslashDouble],
};

const python: Syntax = {
  lineComments: ["#"],
  blockComment: null,
  strings: [tripleSingle, tripleDouble, backslashSingle, backslashDouble],
};

const terraform: Syntax = {
  lineComments: ["#", "//"],
  blockComment: slashStar,
  strings: [backslashDouble],
};

const css: Syntax = {
  lineComments: [],
  blockComment: slashStar,
  strings: [backslashSingle, backslashDouble],
};

const sassy: Syntax = {
  lineComments: ["//"],
  blockComment: slashStar,
  strings: [backslashSingle, backslashDouble],
};

const html: Syntax = {
  lineComments: [],
  blockComment: { open: "<!--", close: "-->" },
  strings: [],
};

const SYNTAX_BY_EXTENSION: Record<string, Syntax> = {
  ".ts": javascript,
  ".tsx": javascript,
  ".mts": javascript,
  ".cts": javascript,
  ".js": javascript,
  ".jsx": javascript,
  ".mjs": javascript,
  ".cjs": javascript,
  ".sql": sql,
  ".sh": shell,
  ".bash": shell,
  ".zsh": shell,
  ".yml": yaml,
  ".yaml": yaml,
  ".py": python,
  ".tf": terraform,
  ".hcl": terraform,
  ".css": css,
  ".scss": sassy,
  ".less": sassy,
  ".html": html,
};

const syntaxFor = (path: string): Syntax | null => {
  const dot = path.lastIndexOf(".");
  const slash = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return dot > slash
    ? (SYNTAX_BY_EXTENSION[path.slice(dot).toLowerCase()] ?? null)
    : null;
};

const lineStartsOf = (source: string): Array<number> => {
  const starts = [0];
  for (
    let index = source.indexOf("\n");
    index !== -1;
    index = source.indexOf("\n", index + 1)
  ) {
    starts.push(index + 1);
  }
  return starts;
};

const lineOf = (lineStarts: Array<number>, offset: number): number => {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((lineStarts[middle] ?? 0) <= offset) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low + 1;
};

const WORD = /[\w$]/;
const KEYWORDS_BEFORE_A_REGEX = new Set([
  "await",
  "case",
  "delete",
  "do",
  "else",
  "in",
  "instanceof",
  "new",
  "of",
  "return",
  "typeof",
  "void",
  "yield",
]);

const endsAValue = (source: string, index: number): boolean => {
  let at = index - 1;
  while (at >= 0 && /\s/.test(source.charAt(at))) {
    at -= 1;
  }
  if (at < 0) {
    return false;
  }
  const char = source.charAt(at);
  if (char === ")" || char === "]" || char === "}") {
    return true;
  }
  if (!WORD.test(char)) {
    return false;
  }
  let start = at;
  while (start >= 0 && WORD.test(source.charAt(start))) {
    start -= 1;
  }
  return !KEYWORDS_BEFORE_A_REGEX.has(source.slice(start + 1, at + 1));
};

const endOfRegexLiteral = (source: string, start: number): number => {
  let index = start + 1;
  let inCharacterClass = false;
  while (index < source.length) {
    const char = source.charAt(index);
    if (char === "\n") {
      return index;
    }
    if (char === "\\") {
      index += 2;
      continue;
    }
    if (char === "[") {
      inCharacterClass = true;
    } else if (char === "]") {
      inCharacterClass = false;
    } else if (char === "/" && !inCharacterClass) {
      return index + 1;
    }
    index += 1;
  }
  return source.length;
};

const URL_SCHEME_CHAR = /[a-z\d+.-]/i;

const looksLikeAUrl = (source: string, index: number): boolean => {
  const colon = index - 1;
  if (source.charAt(colon) !== ":" || /\s/.test(source.charAt(index + 2))) {
    return false;
  }
  let start = colon;
  while (start > 0 && URL_SCHEME_CHAR.test(source.charAt(start - 1))) {
    start -= 1;
  }
  return /^[a-z]/i.test(source.slice(start, colon));
};

const opensALineComment = (
  source: string,
  index: number,
  syntax: Syntax,
): boolean =>
  syntax.lineComments.some(
    (marker) =>
      source.startsWith(marker, index) &&
      !(marker === "//" && looksLikeAUrl(source, index)),
  );

const onlyWhitespaceBefore = (
  source: string,
  lineStarts: Array<number>,
  offset: number,
): boolean =>
  source
    .slice(lineStarts[lineOf(lineStarts, offset) - 1] ?? 0, offset)
    .trim() === "";

const templateTagBefore = (source: string, index: number): string | null => {
  let at = index - 1;
  const skipSpace = () => {
    while (at >= 0 && /\s/.test(source.charAt(at))) {
      at -= 1;
    }
  };

  skipSpace();
  if (source.charAt(at) === ")") {
    let depth = 1;
    at -= 1;
    while (at >= 0 && depth > 0) {
      const char = source.charAt(at);
      if (char === ")") {
        depth += 1;
      } else if (char === "(") {
        depth -= 1;
      }
      at -= 1;
    }
    skipSpace();
  }

  let root: string | null = null;
  while (at >= 0 && WORD.test(source.charAt(at))) {
    const end = at;
    while (at >= 0 && WORD.test(source.charAt(at))) {
      at -= 1;
    }
    root = source.slice(at + 1, end + 1);
    if (source.charAt(at) !== ".") {
      break;
    }
    at -= 1;
    skipSpace();
  }
  return root;
};

const scan = (source: string, syntax: Syntax): Array<Placed> => {
  const lineStarts = lineStartsOf(source);
  const found: Array<Placed> = [];
  const enclosing: Array<Frame> = [];
  let frame: Frame = { kind: "code", syntax, braces: 0 };
  let index = 0;

  const record = (kind: "line" | "block", start: number, end: number) => {
    found.push({
      kind,
      startLine: lineOf(lineStarts, start),
      endLine: lineOf(lineStarts, Math.max(start, end - 1)),
      text: source.slice(start, end),
      ownsLine: onlyWhitespaceBefore(source, lineStarts, start),
    });
  };

  const enter = (next: Frame): Frame => {
    enclosing.push(frame);
    return next;
  };

  const leave = (): Frame =>
    enclosing.pop() ?? { kind: "code", syntax, braces: 0 };

  const hostEndsAt = (start: number): number => {
    if (frame.kind !== "quoted") {
      return source.length;
    }
    const closing = source.indexOf(frame.rule.quote, start);
    return closing === -1 ? source.length : closing;
  };

  while (index < source.length) {
    if (frame.kind === "quoted") {
      const { rule } = frame;
      if (!rule.multiline && source.charAt(index) === "\n") {
        frame = leave();
        continue;
      }
      if (rule.escape === "backslash" && source.charAt(index) === "\\") {
        index += 2;
        continue;
      }
      if (rule.interpolation === true && source.startsWith("${", index)) {
        frame = enter({ kind: "code", syntax: frame.outer, braces: 0 });
        index += 2;
        continue;
      }
      if (source.startsWith(rule.quote, index)) {
        if (
          rule.escape === "double" &&
          source.startsWith(rule.quote, index + rule.quote.length)
        ) {
          index += rule.quote.length * 2;
          continue;
        }
        frame = leave();
        index += rule.quote.length;
        continue;
      }
    }

    const active = frame.kind === "code" ? frame.syntax : frame.contents;
    if (active === null) {
      index += 1;
      continue;
    }

    const rawData = active.rawData;
    if (
      rawData !== undefined &&
      (index === 0 || source.charAt(index - 1) === "\n")
    ) {
      const newline = source.indexOf("\n", index);
      const line = source.slice(
        index,
        newline === -1 ? source.length : newline,
      );
      if (rawData.opens.test(line)) {
        const closed = source.indexOf(rawData.closes, index);
        index = closed === -1 ? source.length : closed + rawData.closes.length;
        continue;
      }
    }

    const block = active.blockComment;
    if (block !== null && source.startsWith(block.open, index)) {
      const closed = source.indexOf(block.close, index + block.open.length);
      const end = Math.min(
        closed === -1 ? source.length : closed + block.close.length,
        hostEndsAt(index),
      );
      record("block", index, end);
      index = end;
      continue;
    }

    if (opensALineComment(source, index, active)) {
      const newline = source.indexOf("\n", index);
      const end = Math.min(
        newline === -1 ? source.length : newline,
        hostEndsAt(index),
      );
      record("line", index, end);
      index = end;
      continue;
    }

    const quoted = active.strings.find((rule) =>
      source.startsWith(rule.quote, index),
    );
    if (quoted !== undefined) {
      const tag =
        quoted.interpolation === true ? templateTagBefore(source, index) : null;
      frame = enter({
        kind: "quoted",
        rule: quoted,
        outer: active,
        contents: tag === null ? null : (active.taggedTemplates?.[tag] ?? null),
      });
      index += quoted.quote.length;
      continue;
    }

    if (
      active.regexLiterals === true &&
      source.charAt(index) === "/" &&
      !endsAValue(source, index)
    ) {
      index = endOfRegexLiteral(source, index);
      continue;
    }

    if (frame.kind === "code") {
      if (source.charAt(index) === "{") {
        frame.braces += 1;
      } else if (source.charAt(index) === "}") {
        if (frame.braces === 0 && enclosing.length > 0) {
          frame = leave();
          index += 1;
          continue;
        }
        frame.braces -= 1;
      }
    }
    index += 1;
  }

  return found;
};

const mergeAdjacentLineComments = (found: Array<Placed>): Array<Comment> => {
  const merged: Array<Placed> = [];
  for (const comment of found) {
    const previous = merged[merged.length - 1];
    const joinable =
      previous !== undefined &&
      previous.kind === "line" &&
      comment.kind === "line" &&
      previous.ownsLine &&
      comment.ownsLine &&
      comment.startLine === previous.endLine + 1;
    if (joinable) {
      merged[merged.length - 1] = {
        ...previous,
        endLine: comment.endLine,
        text: `${previous.text}\n${comment.text}`,
      };
    } else {
      merged.push(comment);
    }
  }
  return merged.map(({ startLine, endLine, text }) => ({
    startLine,
    endLine,
    text,
  }));
};

const isShebang = (comment: Placed): boolean =>
  comment.startLine === 1 && comment.text.startsWith("#!");

const findComments = (source: string, syntax: Syntax): Array<Comment> =>
  mergeAdjacentLineComments(
    scan(source, syntax).filter((comment) => !isShebang(comment)),
  );

const HUNK = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

const parseAddedLines = (diffText: string): Map<string, Set<number>> => {
  const added = new Map<string, Set<number>>();
  let file: string | null = null;
  let newLine = 0;
  let pendingOld = 0;
  let pendingNew = 0;

  for (const line of diffText.split("\n")) {
    if (pendingOld > 0 || pendingNew > 0) {
      if (line.startsWith("\\")) {
        continue;
      }
      if (line.startsWith("+")) {
        if (file !== null) {
          const lines = added.get(file) ?? new Set<number>();
          lines.add(newLine);
          added.set(file, lines);
        }
        newLine += 1;
        pendingNew -= 1;
      } else if (line.startsWith("-")) {
        pendingOld -= 1;
      } else {
        newLine += 1;
        pendingNew -= 1;
        pendingOld -= 1;
      }
      continue;
    }

    if (line.startsWith("+++ ")) {
      const path = line.slice(4).trim();
      file = path === "/dev/null" ? null : path.replace(/^b\//, "");
      continue;
    }

    const hunk = HUNK.exec(line);
    if (hunk !== null) {
      newLine = Number(hunk[2] ?? "1");
      pendingOld = Number(hunk[1] ?? "1");
      pendingNew = Number(hunk[3] ?? "1");
    }
  }

  return added;
};

const commentsTouching = (
  source: string,
  syntax: Syntax,
  lines: Set<number> | "all",
): Array<Comment> =>
  findComments(source, syntax).filter((comment) => {
    if (lines === "all") {
      return true;
    }
    for (let line = comment.startLine; line <= comment.endLine; line += 1) {
      if (lines.has(line)) {
        return true;
      }
    }
    return false;
  });

export { commentsTouching, findComments, parseAddedLines, syntaxFor };
export type { Comment, Syntax };
