import { readFileSync } from "node:fs";
import initSqlJs, { type Database } from "sql.js";
import { beforeAll, describe, expect, it } from "vitest";
import { compare } from "../src/check";
import { createDatabase, run } from "../src/db";
import { exercises } from "../src/exercises";

let db: Database;
beforeAll(async () => {
  const SQL = await initSqlJs();
  db = createDatabase(SQL, readFileSync(new URL("../src/data/courier.sql", import.meta.url), "utf8"));
});

const byId = (id: string) => exercises.find((e) => e.id === id)!;
const verdict = (id: string, sql: string) => compare(run(db, sql), run(db, byId(id).solution), byId(id).ordered);

describe("every exercise", () => {
  it("has a unique id", () => {
    expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length);
  });

  it.each(exercises.map((e) => [e.id, e]))("%s: the solution runs and returns rows", (_, e) => {
    const result = run(db, e.solution);
    expect(result.rows.length).toBeGreaterThan(0);
    expect(compare(result, result, e.ordered).ok).toBe(true);
  });

  it.each(exercises.filter((e) => e.ordered).map((e) => [e.id, e]))(
    "%s: ORDER BY decides the whole order, ties included",
    (_, e) => {
      // SQLite returns rows it doesn't have to sort in reverse with this pragma. If the
      // result changes, the order depended on luck and a correct answer could be rejected.
      const normal = run(db, e.solution);
      db.exec("PRAGMA reverse_unordered_selects = ON");
      try {
        expect(run(db, e.solution).rows).toEqual(normal.rows);
      } finally {
        db.exec("PRAGMA reverse_unordered_selects = OFF");
      }
    },
  );
});

describe("other correct answers pass", () => {
  it.each([
    ["depots", "SELECT city, region, opened_on FROM depots ORDER BY region"],
    ["per-service", "SELECT service, COUNT(*), AVG(price_eur) FROM parcels GROUP BY service"], // unrounded is fine
    ["empty-depot", "SELECT city FROM depots WHERE depot_id NOT IN (SELECT depot_id FROM drivers)"],
    ["never-sent", "SELECT name, signed_up FROM customers c WHERE NOT EXISTS (SELECT 1 FROM parcels p WHERE p.customer_id = c.customer_id)"],
    ["hired-2025", "select name, hired_on from drivers where hired_on like '2025-%' order by 2"],
    ["count-parcels", "SELECT COUNT(parcel_id) AS how_many FROM parcels"],
    ["refunds", "SELECT reason, IFNULL(SUM(refund_eur), 0) FROM complaints GROUP BY 1"],
    ["second-tries", "SELECT p.parcel_id, (SELECT COUNT(*) FROM delivery_attempts a WHERE a.parcel_id = p.parcel_id) AS n FROM parcels p WHERE n > 1"],
  ])("%s", (id, sql) => {
    expect(verdict(id, sql)).toMatchObject({ ok: true });
  });
});

describe("the usual mistakes are caught", () => {
  it.each([
    ["empty-depot", "SELECT d.city FROM depots d JOIN drivers dr ON dr.depot_id = d.depot_id WHERE dr.driver_id IS NULL", "missing"],
    ["open-complaints", "SELECT complaint_id, opened_at, reason FROM complaints WHERE resolved_at = NULL AND opened_at < '2026-11-01' ORDER BY opened_at", "missing"],
    ["success-rate", "SELECT d.city, 100 * SUM(a.outcome = 'delivered') / COUNT(*) AS p FROM delivery_attempts a JOIN drivers dr USING (driver_id) JOIN depots d USING (depot_id) GROUP BY d.city ORDER BY p", "not in your result"],
    ["refunds", "SELECT reason, SUM(refund_eur) FROM complaints GROUP BY reason", "not in your result"],
    ["heaviest", "SELECT parcel_id, weight_kg FROM parcels ORDER BY weight_kg LIMIT 5", "not in your result"],
    ["hired-2025", "SELECT name, hired_on FROM drivers WHERE hired_on LIKE '2025%'", "wrong order"],
    ["hired-2025", "SELECT name FROM drivers WHERE hired_on LIKE '2025%' ORDER BY hired_on", "Expected 2 columns"],
    ["count-parcels", "SELECT COUNT(DISTINCT customer_id) FROM parcels", "not in your result"],
    ["never-sent", "SELECT c.name, c.signed_up FROM customers c JOIN parcels p ON p.customer_id = c.customer_id", "too many"],
    ["driver-depots", "SELECT dr.name, d.city FROM drivers dr, depots d", "too many"],
    ["busy-customers", "SELECT c.name, COUNT(*) AS n FROM parcels p JOIN customers c USING (customer_id) GROUP BY c.customer_id HAVING n > 100 ORDER BY n", "wrong order"],
    ["above-average", "SELECT c.name, ROUND(AVG(price_eur), 2) FROM parcels JOIN customers c USING (customer_id) GROUP BY c.customer_id HAVING AVG(price_eur) > 5", "Some rows are missing"],
  ])("%s: %s", (id, sql, message) => {
    const v = verdict(id, sql);
    expect(v.ok).toBe(false);
    expect(v.message).toContain(message);
  });
});

describe("the data tells the story the exercises expect", () => {
  const one = (sql: string) => db.exec(sql)[0].values[0][0];

  it("Trenčín has opened but has no drivers yet", () => {
    expect(run(db, byId("empty-depot").solution).rows).toEqual([["Trenčín"]]);
  });

  it("the worst driver works in Košice, and Košice's worst month is November", () => {
    expect(run(db, byId("worst-driver").solution).rows[0][1]).toBe("Košice");
    const months = run(db, byId("kosice-november").solution).rows;
    const worst = months.reduce((a, b) => (Number(b[2]) > Number(a[2]) ? b : a));
    expect(worst[0]).toBe("2026-11");
  });

  it("Košice is the depot that struggles", () => {
    expect(run(db, byId("success-rate").solution).rows[0][0]).toBe("Košice");
  });

  it("parcels without an attempt were handed in during the last days", () => {
    expect(one("SELECT MIN(created_at) FROM parcels p WHERE NOT EXISTS (SELECT 1 FROM delivery_attempts a WHERE a.parcel_id = p.parcel_id)")).toMatch(/^2026-11-(2[5-9]|30)/);
  });

  it("November grows the most, Black Friday week is busy", () => {
    const rows = run(db, byId("month-change").solution).rows;
    expect(rows[0][2]).toBeNull();
    expect(rows.at(-1)![2]).toBe(Math.max(...rows.slice(1).map((r) => Number(r[2]))));
  });

  it("no business customer has two parcels at the very same latest minute", () => {
    expect(
      one(`SELECT COUNT(*) FROM (SELECT p.customer_id, p.created_at FROM parcels p JOIN customers c USING (customer_id)
           WHERE c.kind = 'business' AND p.created_at = (SELECT MAX(created_at) FROM parcels q WHERE q.customer_id = p.customer_id)
           GROUP BY p.customer_id HAVING COUNT(*) > 1)`),
    ).toBe(0);
  });

  it("attempts happen after the parcel was handed in", () => {
    expect(one("SELECT COUNT(*) FROM delivery_attempts a JOIN parcels p USING (parcel_id) WHERE a.attempted_at <= p.created_at")).toBe(0);
  });
});
