import type { Database, SqlJsStatic, SqlValue } from "sql.js";

export type Row = SqlValue[];
export interface Result {
  columns: string[];
  rows: Row[];
  ms: number;
  /** More rows than MAX_ROWS came back and the rest were dropped. */
  truncated?: boolean;
}

/** Enough for any exercise; a join without ON can produce millions of rows and freeze the tab. */
export const MAX_ROWS = 10_000;

export class QueryError extends Error {}

/** A fresh database with the courier data loaded. */
export function createDatabase(SQL: SqlJsStatic, script: string): Database {
  const db = new SQL.Database();
  db.exec(script);
  return db;
}

/**
 * Run what the user typed and return the last statement's result, the way a SQL console does.
 * In exercise mode the database is read-only, so a stray DELETE can't break the next exercise.
 */
export function run(db: Database, sql: string, { readOnly = true } = {}): Result {
  const text = sql.trim();
  if (!text) throw new QueryError("Write a query first.");
  db.exec(`PRAGMA query_only = ${readOnly ? "ON" : "OFF"}`);
  const started = performance.now();
  let result: Result = { columns: [], rows: [], ms: 0 };
  try {
    for (const statement of db.iterateStatements(text)) {
      try {
        const columns = statement.getColumnNames();
        const rows: Row[] = [];
        let truncated = false;
        while (statement.step()) {
          if (rows.length === MAX_ROWS) {
            truncated = true;
            break;
          }
          rows.push(statement.get());
        }
        if (columns.length) result = { columns, rows, ms: 0, truncated };
      } finally {
        statement.free();
      }
    }
  } catch (e) {
    throw new QueryError(explain(String((e as Error).message ?? e)));
  }
  result.ms = performance.now() - started;
  return result;
}

/** SQLite's messages are short. Add a pointer where the usual cause is easy to guess. */
export function explain(message: string): string {
  if (/attempt to write a readonly database/.test(message) || /query_only/.test(message))
    return "Exercises are read-only, so INSERT, UPDATE and DELETE are switched off here. Try them in the sandbox.";
  const column = message.match(/no such column: (\S+)/);
  if (column)
    return `${message}. Check the spelling against the schema on the right, and that the table it belongs to is in FROM or JOIN.`;
  const table = message.match(/no such table: (\S+)/);
  if (table) return `${message}. The tables are depots, drivers, customers, parcels, delivery_attempts and complaints.`;
  if (/misuse of aggregate/.test(message))
    return `${message}. Conditions on COUNT, SUM or AVG go in HAVING, not WHERE.`;
  if (/must appear in the GROUP BY|not an aggregate/.test(message)) return message;
  if (/incomplete input/.test(message)) return `${message}. A bracket or quote is probably not closed.`;
  if (/ambiguous column name/.test(message))
    return `${message}. Two of the joined tables have a column with this name; write it as table.column.`;
  return message;
}

export function tableInfo(db: Database): { name: string; rows: number; columns: { name: string; type: string }[] }[] {
  const tables = db.exec("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY rowid")[0]?.values ?? [];
  return tables.map(([name]) => {
    const columns = db.exec(`PRAGMA table_info(${name})`)[0].values.map((c) => ({
      name: String(c[1]),
      type: String(c[2]),
    }));
    const rows = Number(db.exec(`SELECT COUNT(*) FROM ${name}`)[0].values[0][0]);
    return { name: String(name), rows, columns };
  });
}
