import { readFileSync } from "node:fs";
import initSqlJs, { type Database } from "sql.js";
import { beforeAll, describe, expect, it } from "vitest";
import { compare } from "../src/check";
import { createDatabase, explain, MAX_ROWS, QueryError, type Result, run } from "../src/db";

const result = (columns: string[], rows: Result["rows"]): Result => ({ columns, rows, ms: 0 });

describe("compare", () => {
  const answer = result(["city", "n"], [["Nitra", 3], ["Trnava", 5]]);

  it("ignores row order unless it matters", () => {
    const flipped = result(["x", "y"], [["Trnava", 5], ["Nitra", 3]]);
    expect(compare(flipped, answer, false).ok).toBe(true);
    const ordered = compare(flipped, answer, true);
    expect(ordered.ok).toBe(false);
    expect(ordered.message).toContain("row 1 should be (Nitra, 3)");
  });

  it("names the columns it expected", () => {
    expect(compare(result(["city"], [["Nitra"], ["Trnava"]]), answer, false).message).toBe(
      "Expected 2 columns (city, n), your query returns 1.",
    );
  });

  it("counts rows in words people use", () => {
    const v = compare(result(["a", "b"], [["Nitra", 3]]), answer, false);
    expect(v.message).toMatch(/^Your query returns 1 row, the answer has 2\. Some rows are missing/);
  });

  it("treats duplicates as real rows", () => {
    const twice = result(["a", "b"], [["Nitra", 3], ["Nitra", 3]]);
    expect(compare(twice, answer, false).ok).toBe(false);
  });

  it("compares numbers to two decimals and numeric text as numbers", () => {
    const want = result(["avg"], [[4.2133]]);
    expect(compare(result(["a"], [[4.21]]), want, false).ok).toBe(true);
    expect(compare(result(["a"], [["4.21"]]), want, false).ok).toBe(true);
    expect(compare(result(["a"], [[4.22]]), want, false).ok).toBe(false);
  });

  it("keeps NULL and 0 apart", () => {
    expect(compare(result(["a"], [[null]]), result(["a"], [[0]]), false).ok).toBe(false);
  });

  it("calls an answer with one wrong value close", () => {
    const v = compare(result(["a", "b"], [["Nitra", 3], ["Trnava", 6]]), answer, false);
    expect(v).toMatchObject({ ok: false, close: true });
    expect(v.message).toContain("(Trnava, 5)");
  });
});

describe("run", () => {
  let db: Database;
  beforeAll(async () => {
    db = createDatabase(await initSqlJs(), readFileSync(new URL("../src/data/courier.sql", import.meta.url), "utf8"));
  });

  it("returns the last statement's rows", () => {
    const r = run(db, "SELECT 1; SELECT 2 AS two, 3");
    expect(r.columns).toEqual(["two", "3"]);
    expect(r.rows).toEqual([[2, 3]]);
  });

  it("refuses to change data in exercise mode", () => {
    expect(() => run(db, "DELETE FROM parcels")).toThrow(/read-only/);
    expect(db.exec("SELECT COUNT(*) FROM parcels")[0].values[0][0]).toBeGreaterThan(4000);
  });

  it("allows changes in the sandbox", () => {
    run(db, "UPDATE depots SET city = 'Test' WHERE depot_id = 8", { readOnly: false });
    expect(run(db, "SELECT city FROM depots WHERE depot_id = 8").rows).toEqual([["Test"]]);
    run(db, "UPDATE depots SET city = 'Trenčín' WHERE depot_id = 8", { readOnly: false });
  });

  it("stops a runaway join instead of freezing", () => {
    const r = run(db, "SELECT * FROM parcels, delivery_attempts");
    expect(r.truncated).toBe(true);
    expect(r.rows.length).toBe(MAX_ROWS);
    expect(compare(r, result(["a"], [[1]]), false).message).toContain("missing its ON condition");
  });

  it("explains common errors", () => {
    expect(() => run(db, "SELECT nmae FROM drivers")).toThrow(QueryError);
    expect(() => run(db, "SELECT nmae FROM drivers")).toThrow(/no such column: nmae\. Check the spelling/);
    expect(() => run(db, "")).toThrow("Write a query first.");
    expect(explain("misuse of aggregate: COUNT()")).toContain("HAVING");
    expect(explain("ambiguous column name: depot_id")).toContain("table.column");
  });
});
