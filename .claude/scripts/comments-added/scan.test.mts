import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  commentsTouching,
  findComments,
  parseAddedLines,
  syntaxFor,
} from "./scan.mts";

const source = (...lines: Array<string>) => lines.join("\n");

const scanFile = (path: string, text: string) => {
  const syntax = syntaxFor(path);
  if (syntax === null) {
    throw new Error(`no syntax for ${path}`);
  }
  return findComments(text, syntax);
};

const textsIn = (path: string, text: string) =>
  scanFile(path, text).map((comment) => comment.text);

const spansIn = (path: string, text: string) =>
  scanFile(path, text).map(
    (comment) => `${comment.startLine}-${comment.endLine}`,
  );

describe("syntaxFor", () => {
  test("knows the languages comments are usually written in", () => {
    assert.notEqual(syntaxFor("src/a.ts"), null);
    assert.notEqual(syntaxFor("data/migrations/2026/up.sql"), null);
    assert.notEqual(syntaxFor("scripts/build.sh"), null);
    assert.notEqual(syntaxFor("terraform/main.tf"), null);
  });

  test("leaves prose and data files alone", () => {
    assert.equal(syntaxFor("README.md"), null);
    assert.equal(syntaxFor("package.json"), null);
    assert.equal(syntaxFor("Makefile"), null);
    assert.equal(syntaxFor(".github/workflows"), null);
  });
});

describe("findComments in TypeScript", () => {
  test("finds line and block comments", () => {
    const text = source(
      "const a = 1; // trailing",
      "/* block",
      " * body",
      " */",
      "const b = 2;",
    );

    assert.deepEqual(textsIn("a.ts", text), [
      "// trailing",
      "/* block\n * body\n */",
    ]);
    assert.deepEqual(spansIn("a.ts", text), ["1-1", "2-4"]);
  });

  test("ignores comment markers inside strings", () => {
    const text = source(
      `const url = 'https://example.com/a';`,
      `const path = "// not a comment";`,
      "const sql = `SELECT 1 -- not a comment`;",
      "const real = 3; // real",
    );

    assert.deepEqual(textsIn("a.ts", text), ["// real"]);
  });

  test("never reads -- as a comment outside SQL", () => {
    const text = source(
      "for (let i = n; i > 0; i--) {",
      "  total--;",
      "}",
      "run(--verbose);",
    );

    assert.deepEqual(textsIn("a.ts", text), []);
  });

  test("merges a run of line comments that own their lines", () => {
    const text = source(
      "// one",
      "// two",
      "const a = 1; // trailing",
      "// three",
    );

    assert.deepEqual(textsIn("a.ts", text), [
      "// one\n// two",
      "// trailing",
      "// three",
    ]);
  });

  test("does not read a regex literal as a comment", () => {
    const text = source(
      `const path = name.replace(/^b\\//, '');`,
      "const doubled = /a\\/\\/b/.test(name);",
      "const classed = /[/]/.test(name);",
      "const real = 1; // real",
    );

    assert.deepEqual(textsIn("a.ts", text), ["// real"]);
  });

  test("reads a slash after a value as division, not as a regex", () => {
    const text = source(
      "const half = total / 2; // half",
      "const other = (a + b) / c; // other",
    );

    assert.deepEqual(textsIn("a.ts", text), ["// half", "// other"]);
  });

  test("follows a template literal through its interpolations", () => {
    const text = source(
      "const marked = `{${values.map(value => `/*${value}*/`).join('')}}`;",
      "const real = 1; // real",
    );

    assert.deepEqual(textsIn("a.ts", text), ["// real"]);
  });

  test("finds a comment that sits between two tagged templates", () => {
    const text = source(
      "const query = empty",
      "  ? sql`SELECT 1`",
      "  : // one document, best filing",
      "    sql`SELECT 2`;",
    );

    assert.deepEqual(textsIn("a.ts", text), ["// one document, best filing"]);
  });

  test("finds a comment inside a template literal interpolation", () => {
    const text = source(
      "const query = sql`",
      "  SELECT 1",
      "  ${",
      "    isEmpty",
      "      ? sql`ORDER BY rank`",
      "      : // a document filed twice is still one document",
      "        sql`SELECT DISTINCT ON (id) *`",
      "  }`;",
    );

    assert.deepEqual(textsIn("a.ts", text), [
      "// a document filed twice is still one document",
    ]);
  });

  test("does not read the slashes of a bare URL as a comment", () => {
    const text = source(
      '<a href="x">http://localhost:8025</a>',
      "const real = 1; // real",
    );

    assert.deepEqual(textsIn("a.tsx", text), ["// real"]);
  });

  test("does not read the slashes of a file URL as a comment", () => {
    const text = source(
      "<p>file:///tmp/report.pdf</p>",
      "const real = 1; // real",
    );

    assert.deepEqual(textsIn("a.tsx", text), ["// real"]);
  });

  test("reads // straight after a colon as a comment when no URL follows", () => {
    const text = source(
      "switch (n) {",
      "  case 1://one",
      "  default:// two",
      "}",
      "const a = { b:// three",
      "  c: 1 };",
    );

    assert.deepEqual(textsIn("a.ts", text), ["//one", "// two", "// three"]);
  });

  test("keeps an unterminated block comment to the end of the file", () => {
    const text = source("const a = 1;", "/* never closed");

    assert.deepEqual(spansIn("a.ts", text), ["2-2"]);
  });
});

describe("findComments in tagged SQL templates", () => {
  test("reads -- inside a sql.fragment template as a comment", () => {
    const text = source(
      "const query = sql.fragment`",
      "  SELECT id",
      "  -- a filing is a row of its own",
      "  FROM documents`;",
    );

    assert.deepEqual(textsIn("a.ts", text), [
      "-- a filing is a row of its own",
    ]);
  });

  test("reads the other tagged forms of sql templates", () => {
    const typed = source(
      "const q = sql.type(Document)`",
      "  SELECT 1 -- typed",
      "`;",
    );
    const bare = source("const q = sql`", "  SELECT 1 -- bare", "`;");

    assert.deepEqual(textsIn("a.ts", typed), ["-- typed"]);
    assert.deepEqual(textsIn("a.ts", bare), ["-- bare"]);
  });

  test("leaves an untagged template literal alone", () => {
    const text = source("const label = `a -- b`;", "const real = 1; // real");

    assert.deepEqual(textsIn("a.ts", text), ["// real"]);
  });

  test("ignores -- inside a string in the query", () => {
    const text = source(
      "const query = sql.fragment`",
      "  SELECT * FROM t WHERE note = '-- not a comment'",
      "`;",
    );

    assert.deepEqual(textsIn("a.ts", text), []);
  });

  test("does not read // as a comment in the query, since SQL has none", () => {
    const text = source("const query = sql.fragment`", "  SELECT a // b", "`;");

    assert.deepEqual(textsIn("a.ts", text), []);
  });

  test("reads a block comment in the query", () => {
    const text = source(
      "const query = sql.fragment`",
      "  /* the archive rows are never queried */",
      "  SELECT 1`;",
    );

    assert.deepEqual(textsIn("a.ts", text), [
      "/* the archive rows are never queried */",
    ]);
  });

  test("goes back to JavaScript inside an interpolation", () => {
    const text = source(
      "const query = sql.fragment`",
      "  SELECT 1 -- in the query",
      "  ${",
      "    // in the interpolation",
      "    clause",
      "  }`;",
    );

    assert.deepEqual(textsIn("a.ts", text), [
      "-- in the query",
      "// in the interpolation",
    ]);
  });

  test("finds a comment in a query nested inside an interpolation", () => {
    const text = source(
      "const query = sql.fragment`",
      "  SELECT 1",
      "  ${isEmpty ? sql.fragment`WHERE FALSE -- nothing matches` : empty}",
      "`;",
    );

    assert.deepEqual(textsIn("a.ts", text), ["-- nothing matches"]);
  });
});

describe("findComments in SQL", () => {
  test("reads -- as a comment with or without a space after it", () => {
    const text = source("SELECT 1; -- spaced", "SELECT 2; --tight");

    assert.deepEqual(textsIn("up.sql", text), ["-- spaced", "--tight"]);
  });

  test("ignores -- inside a string literal", () => {
    const text = source(
      `INSERT INTO t (note) VALUES ('a -- b');`,
      `UPDATE t SET note = 'c' WHERE note = '-- d';`,
    );

    assert.deepEqual(textsIn("up.sql", text), []);
  });

  test("closes a string on a doubled quote, not on the escaped one", () => {
    const text = source(
      `SELECT 'it''s -- still a string';`,
      `SELECT 2; -- a comment`,
    );

    assert.deepEqual(textsIn("up.sql", text), ["-- a comment"]);
  });

  test("ignores -- inside a quoted identifier", () => {
    const text = source(`SELECT "weird--column" FROM t;`);

    assert.deepEqual(textsIn("up.sql", text), []);
  });

  test("reads the rows of a COPY block as data, not as SQL", () => {
    const text = source(
      "COPY public.notes (id, body) FROM stdin;",
      "1 it's a note -- with dashes",
      "\\.",
      "SELECT 1; -- a comment",
    );

    assert.deepEqual(textsIn("up.sql", text), ["-- a comment"]);
  });

  test("finds block comments too", () => {
    const text = source(
      "/* partial index: the archive rows are never queried */",
      "CREATE INDEX ...;",
    );

    assert.deepEqual(textsIn("up.sql", text), [
      "/* partial index: the archive rows are never queried */",
    ]);
  });

  test("reads a multi-line string as one string", () => {
    const text = source(
      `SELECT 'line one`,
      `line two -- not a comment';`,
      "SELECT 3; -- real",
    );

    assert.deepEqual(textsIn("up.sql", text), ["-- real"]);
  });
});

describe("findComments in other languages", () => {
  test("skips a shell shebang but keeps its comments", () => {
    const text = source(
      "#!/usr/bin/env bash",
      "# why this exists",
      `echo '# not a comment'`,
    );

    assert.deepEqual(textsIn("run.sh", text), ["# why this exists"]);
  });

  test("ignores # inside a quoted YAML value", () => {
    const text = source(
      'color: "#ff0000"',
      "ram: [8, 16] # headroom for the client build",
    );

    assert.deepEqual(textsIn("runs-on.yml", text), [
      "# headroom for the client build",
    ]);
  });

  test("does not read // as a comment in plain CSS", () => {
    const text = source("a { color: red } // not a comment", "/* a comment */");

    assert.deepEqual(textsIn("a.css", text), ["/* a comment */"]);
  });

  test("reads HTML comments", () => {
    const text = source("<div>", "<!-- why -->", "</div>");

    assert.deepEqual(textsIn("a.html", text), ["<!-- why -->"]);
  });

  test("ignores # inside a Python docstring", () => {
    const text = source(
      "def f():",
      '    """not # a comment"""',
      "    return 1  # a comment",
    );

    assert.deepEqual(textsIn("a.py", text), ["# a comment"]);
  });
});

describe("parseAddedLines", () => {
  const diff = source(
    "diff --git a/src/a.ts b/src/a.ts",
    "--- a/src/a.ts",
    "+++ b/src/a.ts",
    "@@ -4,0 +5,2 @@ const x = 1;",
    "+// added",
    "+const y = 2;",
    "@@ -20 +22 @@ const z = 3;",
    "-const old = 4;",
    "+const next = 4;",
    "diff --git a/src/b.ts b/src/b.ts",
    "--- a/src/b.ts",
    "+++ b/src/b.ts",
    "@@ -1,2 +0,0 @@",
    "-gone();",
    "-also();",
    "",
  );

  test("collects the new-side line numbers of added lines", () => {
    assert.deepEqual(
      parseAddedLines(diff).get("src/a.ts"),
      new Set([5, 6, 22]),
    );
  });

  test("records nothing for a file that only lost lines", () => {
    assert.equal(parseAddedLines(diff).has("src/b.ts"), false);
  });

  test("skips a deleted file", () => {
    const deletion = source(
      "diff --git a/src/c.ts b/src/c.ts",
      "--- a/src/c.ts",
      "+++ /dev/null",
      "@@ -1 +0,0 @@",
      "-gone();",
    );

    assert.equal(parseAddedLines(deletion).size, 0);
  });

  test("reads a +++ line inside a hunk as content, not as a header", () => {
    const tricky = source(
      "diff --git a/src/d.ts b/src/d.ts",
      "--- a/src/d.ts",
      "+++ b/src/d.ts",
      "@@ -1,0 +1,2 @@",
      "+++count;",
      "+const e = 1;",
    );

    assert.deepEqual(parseAddedLines(tricky).get("src/d.ts"), new Set([1, 2]));
  });

  test("counts context lines when the diff carries context", () => {
    const contextual = source(
      "diff --git a/src/e.ts b/src/e.ts",
      "--- a/src/e.ts",
      "+++ b/src/e.ts",
      "@@ -1,3 +1,4 @@",
      " const a = 1;",
      "+// added",
      " const b = 2;",
      " const c = 3;",
    );

    assert.deepEqual(parseAddedLines(contextual).get("src/e.ts"), new Set([2]));
  });
});

describe("commentsTouching", () => {
  const syntax = syntaxFor("a.ts");
  const text = source(
    "// untouched",
    "const a = 1;",
    "/* touched",
    " * body",
    " */",
    "const b = 2; // also touched",
  );

  test("keeps only the comments that overlap an added line", () => {
    if (syntax === null) {
      throw new Error("no syntax");
    }

    assert.deepEqual(
      commentsTouching(text, syntax, new Set([4, 6])).map(
        (comment) => comment.startLine,
      ),
      [3, 6],
    );
  });

  test("keeps every comment when the whole file is new", () => {
    if (syntax === null) {
      throw new Error("no syntax");
    }

    assert.equal(commentsTouching(text, syntax, "all").length, 3);
  });
});
