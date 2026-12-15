import { correctStamp, doneSeal, logoSeal } from "./seals";
// self-hosted type: Zen Kaku Gothic New for the text, IBM Plex Mono for SQL; latin-ext covers Slovak names in the data
import "@fontsource/zen-kaku-gothic-new/latin-400.css";
import "@fontsource/zen-kaku-gothic-new/latin-ext-400.css";
import "@fontsource/zen-kaku-gothic-new/latin-500.css";
import "@fontsource/zen-kaku-gothic-new/latin-ext-500.css";
import "@fontsource/zen-kaku-gothic-new/latin-700.css";
import "@fontsource/zen-kaku-gothic-new/latin-ext-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-ext-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-ext-500.css";
import "./styles.css";
import initSqlJs from "sql.js";
import type { Database } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import courierSql from "./data/courier.sql?raw";
import { compare } from "./check";
import { createDatabase, QueryError, type Result, run, tableInfo } from "./db";
import { chapters, type Exercise, exercises, TODAY } from "./exercises";
import { highlight } from "./highlight";

// ---------------------------------------------------------------- state

interface Saved {
  solved: string[];
  drafts: Record<string, string>;
}
const STORE = "sql-dojo:v1";
const SANDBOX = "__sandbox";
const SANDBOX_START = "-- Anything goes here, including INSERT, UPDATE and DELETE.\n-- \"Reset data\" puts everything back.\nSELECT * FROM depots;";

function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    return { solved: Array.isArray(s.solved) ? s.solved : [], drafts: s.drafts ?? {} };
  } catch {
    return { solved: [], drafts: {} };
  }
}
const saved = load();
const save = () => localStorage.setItem(STORE, JSON.stringify(saved));

let db: Database;
let sandboxDb: Database | null = null;
let current: Exercise | null = exercises[0];
let failedChecks = 0;
const expectedCache = new Map<string, Result>();

// ---------------------------------------------------------------- tiny DOM helper

type Child = Node | string | null | undefined | false;
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "class") el.className = String(v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}
const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const fill = (el: HTMLElement, ...children: Child[]) =>
  el.replaceChildren(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));

/** `code` in exercise texts becomes <code>. Everything else stays plain text. */
function rich(text: string): DocumentFragment {
  const f = document.createDocumentFragment();
  text.split(/(`[^`]+`)/).forEach((part) => {
    f.append(part.startsWith("`") ? h("code", {}, part.slice(1, -1)) : part);
  });
  return f;
}

// ---------------------------------------------------------------- layout

function shell(): void {
  document.body.replaceChildren(
    h(
      "header",
      { class: "top" },
      h("a", { class: "brand", href: "#/" }, seal("brand-mark", logoSeal()), "sql-dojo"),
      h("p", { class: "tagline" }, "SQL practice on a courier company's data. Everything runs in your browser."),
      h(
        "div",
        { class: "top-right" },
        h("span", { class: "progress", id: "progress", "aria-live": "polite" }),
        h("span", { class: "stamp-card", id: "stamp-card", "aria-hidden": "true" }),
        h("a", { class: "mode", id: "sandbox-link", href: "#/sandbox" }, "Sandbox"),
      ),
    ),
    h(
      "div",
      { class: "layout" },
      h("nav", { class: "exercises", id: "nav", "aria-label": "Exercises" }),
      h("main", { id: "main" }),
      h("aside", { class: "schema", id: "schema", "aria-label": "Tables" }),
    ),
  );
}

function renderNav(): void {
  const nav = $("#nav");
  const select = h("select", { class: "nav-select", "aria-label": "Exercise", onchange: (e: Event) => go((e.target as HTMLSelectElement).value) });
  const list = h("div", { class: "nav-list" });
  chapters.forEach((chapter, ci) => {
    const group = h("optgroup", { label: `${ci + 1}. ${chapter}` });
    const items = h("ol", { class: "nav-items" });
    exercises
      .filter((e) => e.chapter === chapter)
      .forEach((e) => {
        const n = exercises.indexOf(e) + 1;
        const done = saved.solved.includes(e.id);
        const active = current?.id === e.id;
        group.append(h("option", { value: e.id, selected: active }, `${n}. ${e.title}${done ? " ✓" : ""}`));
        items.append(
          h(
            "li",
            {},
            h(
              "a",
              { href: `#/${e.id}`, class: `nav-item${active ? " active" : ""}${done ? " done" : ""}`, "aria-current": active ? "page" : undefined },
              h("span", { class: "nav-num" }, String(n)),
              h("span", { class: "nav-title" }, e.title),
              done ? seal("nav-done", doneSeal(), "solved") : null,
            ),
          ),
        );
      });
    select.append(group);
    list.append(h("section", {}, h("h2", {}, `${ci + 1}. ${chapter}`), items));
  });
  nav.replaceChildren(select, list);
  const solved = exercises.filter((e) => saved.solved.includes(e.id)).length;
  $("#progress").textContent = `${solved} of ${exercises.length} solved`;
  // a stamp card, like the ones children fill in day by day: one square per exercise
  $("#stamp-card").replaceChildren(...exercises.map((e) => h("span", { class: saved.solved.includes(e.id) ? "cell done" : "cell" })));
  $("#sandbox-link").classList.toggle("active", current === null);
}

function renderSchema(target: Database): void {
  const panel = $("#schema");
  const tables = tableInfo(target);
  panel.replaceChildren(
    h("h2", {}, "Tables"),
    h("p", { class: "muted small" }, `The data runs from 1 June to 30 November 2026. Today, as far as the data knows, is ${TODAY}. Click a name to put it in the editor.`),
    ...tables.map((t) =>
      h(
        "details",
        { class: "table", open: ["parcels", "delivery_attempts"].includes(t.name) },
        h("summary", {}, h("button", { type: "button", class: "insert", onclick: (e: Event) => (e.preventDefault(), insert(t.name)) }, t.name), h("span", { class: "muted small" }, t.rows.toLocaleString("en"))),
        h(
          "ul",
          {},
          ...t.columns.map((c) => h("li", {}, h("button", { type: "button", class: "insert", onclick: () => insert(c.name) }, c.name), h("span", { class: "type" }, c.type.toLowerCase()))),
        ),
      ),
    ),
  );
}

// ---------------------------------------------------------------- editor

function editor(initial: string, onRun: () => void): HTMLElement {
  const code = h("code");
  const pre = h("pre", { class: "editor-highlight", "aria-hidden": "true" }, code);
  const area = h("textarea", {
    id: "sql",
    class: "editor-input",
    spellcheck: "false",
    autocapitalize: "off",
    autocomplete: "off",
    "aria-label": "SQL query",
    "aria-describedby": "editor-keys",
  });
  area.value = initial;
  let escaped = false;
  const sync = () => {
    highlight(area.value, code);
    pre.scrollTop = area.scrollTop;
    pre.scrollLeft = area.scrollLeft;
    saved.drafts[current ? current.id : SANDBOX] = area.value;
    save();
  };
  area.addEventListener("input", sync);
  area.addEventListener("scroll", () => {
    pre.scrollTop = area.scrollTop;
    pre.scrollLeft = area.scrollLeft;
  });
  area.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      onRun();
      return;
    }
    if (e.key === "Escape") {
      escaped = true;
      return;
    }
    if (e.key === "Tab" && !e.shiftKey && !escaped) {
      e.preventDefault();
      area.setRangeText("  ", area.selectionStart, area.selectionEnd, "end");
      sync();
    }
    escaped = false;
  });
  highlight(initial, code);
  return h("div", { class: "editor" }, pre, area);
}

function insert(text: string): void {
  const area = document.getElementById("sql") as HTMLTextAreaElement | null;
  if (!area) return;
  area.focus();
  area.setRangeText(text, area.selectionStart, area.selectionEnd, "end");
  area.dispatchEvent(new Event("input"));
}

// ---------------------------------------------------------------- results

function table(result: Result, limit = 500): HTMLElement {
  if (!result.columns.length) return h("p", { class: "muted" }, "Done. The statement doesn't return rows.");
  const shown = result.rows.slice(0, limit);
  const numeric = result.columns.map((_, i) => shown.length > 0 && shown.every((r) => r[i] === null || typeof r[i] === "number"));
  return h(
    "div",
    { class: "result-scroll", tabindex: "0", role: "region", "aria-label": "Query result" },
    h(
      "table",
      { class: "result" },
      h("thead", {}, h("tr", {}, ...result.columns.map((c, i) => h("th", { class: numeric[i] ? "num" : undefined, scope: "col" }, c)))),
      h(
        "tbody",
        {},
        ...shown.map((r) =>
          h(
            "tr",
            {},
            ...r.map((v, i) =>
              v === null
                ? h("td", { class: `null${numeric[i] ? " num" : ""}` }, "NULL")
                : h("td", { class: numeric[i] ? "num" : undefined }, typeof v === "number" && !Number.isInteger(v) ? String(Math.round(v * 1e6) / 1e6) : String(v)),
            ),
          ),
        ),
      ),
    ),
  );
}

function meta(result: Result): string {
  const n = result.rows.length;
  const count = result.truncated ? `more than ${n.toLocaleString("en")} rows` : `${n.toLocaleString("en")} row${n === 1 ? "" : "s"}`;
  const shown = n > 500 ? `, showing the first 500` : "";
  return `${count}${shown} · ${result.ms < 1 ? "<1" : Math.round(result.ms)} ms`;
}

function verdictBox(kind: "ok" | "wrong" | "close" | "error", text: string): HTMLElement {
  const icon = { ok: "", wrong: "×", close: "△", error: "×" }[kind];
  const label = { ok: "Correct", wrong: "Not yet", close: "Almost", error: "Error" }[kind];
  return h(
    "div",
    { class: `verdict ${kind}`, role: "status" },
    kind === "ok" ? seal("stamp", correctStamp()) : h("span", { class: "verdict-icon", "aria-hidden": "true" }, icon),
    h("strong", {}, label),
    h("span", {}, text.replace(/^Correct\.\s*/, "")),
  );
}

/** An SVG seal from seals.ts in a span; the markup is built from constants, never from user input. */
function seal(cls: string, svg: string, label?: string): HTMLElement {
  const el = h("span", label ? { class: cls, role: "img", "aria-label": label } : { class: cls, "aria-hidden": "true" });
  el.innerHTML = svg;
  return el;
}

function solvedBadge(): HTMLElement {
  return h("span", { class: "solved-badge" }, seal("mini-seal", doneSeal()), "solved");
}

// ---------------------------------------------------------------- pages

function expected(ex: Exercise): Result {
  let r = expectedCache.get(ex.id);
  if (!r) {
    r = run(db, ex.solution);
    expectedCache.set(ex.id, r);
  }
  return r;
}

function renderExercise(ex: Exercise): void {
  current = ex;
  failedChecks = 0;
  const n = exercises.indexOf(ex) + 1;
  const next = exercises[n];
  const output = h("div", { class: "output", id: "output" });
  const solution = h("div", { class: "solution", hidden: true });
  const hint = h("p", { class: "hint", hidden: true }, rich(ex.hint));
  const want = expected(ex);

  const check = () => {
    const area = $("#sql") as HTMLTextAreaElement;
    output.replaceChildren();
    let got: Result;
    try {
      got = run(db, area.value);
    } catch (e) {
      output.append(verdictBox("error", e instanceof QueryError ? e.message : String(e)));
      failedChecks++;
      return;
    }
    const verdict = compare(got, want, ex.ordered);
    if (verdict.ok) {
      if (!saved.solved.includes(ex.id)) {
        saved.solved.push(ex.id);
        $("main h1").append(solvedBadge());
      }
      save();
      renderNav();
      output.append(verdictBox("ok", verdict.message));
      if (next) output.append(h("a", { class: "button primary next", href: `#/${next.id}` }, `Next: ${next.title} →`));
      else output.append(h("p", { class: "muted" }, "That was the last one. The sandbox is open for anything else."));
    } else {
      failedChecks++;
      output.append(verdictBox(verdict.close ? "close" : "wrong", verdict.message));
    }
    output.append(h("p", { class: "meta" }, meta(got)), table(got));
  };

  const showSolution = () => {
    solution.hidden = false;
    solution.replaceChildren(
      h("pre", { class: "solution-code" }, ex.solution),
      h(
        "button",
        {
          type: "button",
          class: "button",
          onclick: () => {
            const area = $("#sql") as HTMLTextAreaElement;
            area.value = ex.solution;
            area.dispatchEvent(new Event("input"));
            area.focus();
          },
        },
        "Copy into the editor",
      ),
      h("p", { class: "muted small" }, "There's usually more than one right query. Yours counts if it returns the same rows."),
    );
  };

  const draft = saved.drafts[ex.id] ?? "";
  fill(
    $("#main"),
    h("p", { class: "eyebrow" }, `${chapters.indexOf(ex.chapter) + 1}. ${ex.chapter} · exercise ${n} of ${exercises.length}`),
    h("h1", {}, ex.title, saved.solved.includes(ex.id) ? solvedBadge() : null),
    h("p", { class: "task" }, rich(ex.task)),
    ex.ordered ? h("p", { class: "muted small" }, "The order of the rows counts here.") : null,
    editor(draft, check),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "button", class: "button primary", id: "run", onclick: check }, "Run and check"),
      h("button", { type: "button", class: "button", onclick: () => (hint.hidden = !hint.hidden) }, "Hint"),
      h("button", { type: "button", class: "button", onclick: showSolution }, "Show a solution"),
      h("span", { class: "keys muted small", id: "editor-keys" }, "Ctrl+Enter runs. Tab indents; Esc then Tab leaves the editor."),
    ),
    hint,
    solution,
    output,
    h(
      "details",
      { class: "peek" },
      h("summary", {}, `Peek at the expected result (${want.rows.length.toLocaleString("en")} row${want.rows.length === 1 ? "" : "s"})`),
      table({ ...want, rows: want.rows.slice(0, 5) }),
      want.rows.length > 5 ? h("p", { class: "muted small" }, `…and ${(want.rows.length - 5).toLocaleString("en")} more.`) : null,
    ),
  );
  renderNav();
  renderSchema(db);
  document.title = `${ex.title} · sql-dojo`;
}

function renderSandbox(): void {
  current = null;
  sandboxDb ??= createDatabase(SQL, courierSql);
  const output = h("div", { class: "output" });
  const exec = () => {
    output.replaceChildren();
    try {
      const r = run(sandboxDb!, ($("#sql") as HTMLTextAreaElement).value, { readOnly: false });
      output.append(h("p", { class: "meta" }, meta(r)), table(r));
      renderSchema(sandboxDb!);
    } catch (e) {
      output.append(verdictBox("error", e instanceof QueryError ? e.message : String(e)));
    }
  };
  const reset = () => {
    sandboxDb?.close();
    sandboxDb = createDatabase(SQL, courierSql);
    renderSchema(sandboxDb);
    output.replaceChildren(h("p", { class: "muted" }, "The data is back to how it started."));
  };
  $("#main").replaceChildren(
    h("p", { class: "eyebrow" }, "Sandbox"),
    h("h1", {}, "Try anything"),
    h("p", { class: "task" }, "A separate copy of the data where you can also change things. The exercises never see what happens here."),
    editor(saved.drafts[SANDBOX] ?? SANDBOX_START, exec),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "button", class: "button primary", id: "run", onclick: exec }, "Run"),
      h("button", { type: "button", class: "button", onclick: reset }, "Reset data"),
      h("span", { class: "keys muted small", id: "editor-keys" }, "Ctrl+Enter runs."),
    ),
    output,
  );
  renderNav();
  renderSchema(sandboxDb);
  document.title = "Sandbox · sql-dojo";
}

function go(id: string): void {
  location.hash = `#/${id}`;
}

function route(): void {
  const id = location.hash.replace(/^#\/?/, "");
  if (id === "sandbox") return renderSandbox();
  const ex = exercises.find((e) => e.id === id) ?? exercises.find((e) => !saved.solved.includes(e.id)) ?? exercises[0];
  renderExercise(ex);
}

// ---------------------------------------------------------------- start

let SQL: Awaited<ReturnType<typeof initSqlJs>>;
async function start(): Promise<void> {
  shell();
  $("#main").replaceChildren(h("p", { class: "muted" }, "Loading the database…"));
  try {
    SQL = await initSqlJs({ locateFile: () => wasmUrl });
    db = createDatabase(SQL, courierSql);
  } catch (e) {
    $("#main").replaceChildren(h("p", { class: "verdict error" }, `The database couldn't start: ${String(e)}`));
    return;
  }
  window.addEventListener("hashchange", route);
  route();
}

start();
