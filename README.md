# sql-dojo

27 SQL exercises on the database of a small parcel courier. You write a query, it runs on SQLite inside your browser, and you find out straight away whether the rows are right. If they aren't, you're told what's wrong with them.

**Try it: [fedik-true.github.io/sql-dojo](https://fedik-true.github.io/sql-dojo/)**. Nothing to install and no account. Progress is saved in your browser.

![An exercise solved](docs/screenshots/exercise-correct.png)

## Why

Practice is only as good as its feedback. "Wrong" doesn't teach anything. "Your query returns 0 rows, the answer has 1: an inner join where a LEFT JOIN is needed?" does. Most of the work in this project went into that sentence: comparing result sets fairly and explaining the difference in a way that points at the usual mistake.

![A wrong answer with a hint](docs/screenshots/exercise-wrong.png)

## What's in it

**27 exercises in 7 chapters**: reading data, counting and grouping, joins, NULL and CASE, subqueries and CTEs, window functions, and two small investigations at the end ("Who fails the most?", "What happened in Košice?").

**One company's six months.** 8 depots, 26 drivers, 260 customers, 4,616 parcels, 4,918 delivery attempts and 147 complaints, from June to November 2026. The data is made up by a seeded script (`scripts/make-data.mjs`), but it has stories in it that the queries uncover: a depot that opened two weeks ago and has nobody hired yet, a driver who fails a third of their deliveries, a short-staffed November in Košice, the Black Friday week and parcels still on their way when the data ends.

**Checking by result, not by query text.** Any query that returns the right rows counts, whether it uses a LEFT JOIN, NOT EXISTS or NOT IN. The rules:

- Rows are compared as a set (duplicates included) unless the order is part of the task, which the task says.
- The number and order of columns matter, their names don't.
- Numbers are compared to two decimals, so an unrounded `AVG` still passes where the task says "rounded to cents".
- NULL is not 0.

**Feedback that points somewhere.** Wrong column count, too many rows ("a join that repeats rows?"), missing rows ("an inner join where a LEFT JOIN is needed?"), one value off, right rows in the wrong order. SQLite's own error messages get a line of help too: `no such column` says where to look, `misuse of aggregate` says HAVING.

**Safe to experiment.** Exercises run on a read-only database (`PRAGMA query_only`), so a stray `DELETE` can't break the next exercise. The sandbox has its own copy where anything goes, with a reset button. A join without `ON` that would produce millions of rows is cut off at 10,000 instead of freezing the tab.

**Small things:** Ctrl+Enter runs, Tab indents (Esc then Tab leaves the editor), clicking a table or column name in the schema types it, there's a hint and a solution for every exercise, and you can peek at the first rows of the expected result. Dark mode follows the system. On a phone the exercise list turns into a dropdown.

| Dark mode, window functions | Phone |
|---|---|
| ![Dark mode](docs/screenshots/dark-window-functions.png) | ![Phone](docs/screenshots/phone.png) |

## Design

The look comes from Japanese stationery and from Kenya Hara's work for Muji: unbleached paper, black ink, a lot of empty space and one colour, the vermilion of a seal. The editor is a page from a ruled notebook. Answers are marked the way a teacher marks homework in red pen, × for wrong and △ for almost. A correct one gets a round 正解 ("correct answer") stamp, and solved exercises get 済 ("done") in the list. The squares in the header are a stamp card with one square per exercise.

The kanji on the seals are SVG paths traced from the Shippori Mincho typeface by `scripts/make-seals.py`, so they show up without a Japanese font on the machine. A noise filter takes a little ink off each stamp so it looks pressed rather than printed. The text is set in Zen Kaku Gothic New and the SQL in IBM Plex Mono. Both are served with the page (SIL Open Font License), nothing loads from a font CDN.

## Keeping the exercises fair

An exercise is only fair if every correct answer passes, and the tests check that from several sides:

- Every solution runs and returns rows.
- Where the order counts, the expected order must not depend on luck. The test runs each solution again with `PRAGMA reverse_unordered_selects`, which makes SQLite return rows that aren't explicitly sorted in a different order, and the result has to stay the same. An early version of "The biggest senders" had two customers with the same count, so the expected order was a coin toss. The task now says how to break ties, and this test keeps it that way.
- Other correct ways to write a query pass: `NOT IN` instead of a `LEFT JOIN`, `IFNULL` instead of `COALESCE`, an unrounded average, a correlated subquery.
- Twelve typical mistakes are rejected with the right message: `= NULL`, an inner join where a left join is needed, integer division in a percentage, a forgotten `COALESCE`, a join without `ON` and others.
- The data still tells its stories: Trenčín has no drivers, the worst driver works in Košice, Košice's worst month is November, parcels without an attempt are from the last days of November. If someone changes the generator, these fail before the exercises silently stop making sense.
- CI regenerates the data and checks that the file in the repo matches the generator byte for byte.

78 unit tests (Vitest) and 7 end-to-end tests (Playwright) that click through the real build: solving, wrong answers, errors, read-only mode, the sandbox, the schema panel, the runaway join, and the phone layout.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests
npx playwright install chromium
npm run e2e          # builds, serves and clicks through it
npm run build        # static files in dist/
npm run data         # regenerate src/data/courier.sql
```

The repo deploys itself to GitHub Pages on every push to `main` (`.github/workflows/pages.yml`). In a fork, turn Pages on under Settings → Pages → Source: GitHub Actions.

## Under the hood

- [sql.js](https://sql.js.org) is SQLite compiled to WebAssembly. The whole database lives in the browser tab, so there's no server to run or pay for.
- TypeScript and Vite, no UI framework. The page is small enough that a 20-line DOM helper is simpler than a framework.
- The editor is a plain `<textarea>` with a highlighted copy of the text drawn behind it. That keeps native undo, spellcheck control, mobile keyboards and screen reader support without an editor library.
- Everything from the database reaches the page through `textContent`, never `innerHTML`.
- The download is about 150 KB of gzipped JavaScript (most of it the data) plus SQLite itself, a 690 KB WebAssembly file (340 KB gzipped). Browsers cache both.

## Ideas for later

- Exercises that change data (UPDATE, DELETE) and check the table afterwards.
- `EXPLAIN QUERY PLAN` next to the result, with a chapter on indexes.
- A link that shares a query.

## How it was built

Built with an AI coding agent (Claude Code).

## License

[MIT](LICENSE)
