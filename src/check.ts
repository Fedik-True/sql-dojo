import type { Result, Row } from "./db";

export interface Verdict {
  ok: boolean;
  /** One sentence for the learner: what's wrong, in terms of their own result. */
  message: string;
  /** Close enough that a hint about the details helps more than starting over. */
  close?: boolean;
}

/** Numbers are compared to two decimals, so ROUND(x, 2) and an unrounded AVG both pass. */
function normal(value: Row[number]): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
  if (value instanceof Uint8Array) return `blob:${value.length}`;
  const text = String(value).trim();
  // "12" and 12 are the same answer; SQLite hands back numbers as text after some string functions
  return /^-?\d+(\.\d+)?$/.test(text) ? normal(Number(text)) : text;
}

const key = (row: Row) => row.map(normal).join("␟");

function counts(rows: Row[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
  return m;
}

const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;

export function compare(got: Result, expected: Result, ordered: boolean): Verdict {
  if (got.truncated) {
    return {
      ok: false,
      message: "Your query returns more than 10,000 rows, far more than the answer. Is a join missing its ON condition?",
    };
  }
  const want = expected.columns.length;
  if (got.columns.length !== want) {
    return {
      ok: false,
      message: `Expected ${plural(want, "column")} (${expected.columns.join(", ")}), your query returns ${got.columns.length}.`,
    };
  }
  if (got.rows.length !== expected.rows.length) {
    const more = got.rows.length > expected.rows.length;
    return {
      ok: false,
      message:
        `Your query returns ${plural(got.rows.length, "row")}, the answer has ${expected.rows.length.toLocaleString("en")}. ` +
        (more ? "Something lets too many rows through: a missing condition or a join that repeats rows?" : "Some rows are missing: a condition that's too strict, or an inner join where a LEFT JOIN is needed?"),
    };
  }
  const mine = counts(got.rows);
  const theirs = counts(expected.rows);
  const missing = [...theirs].filter(([k, n]) => (mine.get(k) ?? 0) < n);
  if (missing.length) {
    const example = expected.rows.find((r) => missing.some(([k]) => k === key(r)))!;
    const sameShape = got.rows.filter((r) => !theirs.has(key(r))).length;
    return {
      ok: false,
      close: sameShape <= 2,
      message: `${plural(missing.length, "row")} of the answer ${missing.length === 1 ? "is" : "are"} not in your result, for example (${example.map(normal).join(", ")}).`,
    };
  }
  if (ordered) {
    const firstOff = got.rows.findIndex((r, i) => key(r) !== key(expected.rows[i]));
    if (firstOff !== -1) {
      return {
        ok: false,
        close: true,
        message: `Right rows, wrong order: row ${firstOff + 1} should be (${expected.rows[firstOff].map(normal).join(", ")}). Check ORDER BY.`,
      };
    }
  }
  return { ok: true, message: `Correct. ${plural(got.rows.length, "row")}, all as expected.` };
}
