// Writes src/data/courier.sql: six months of a small parcel courier, made up but shaped like the real thing.
// The same seed gives the same file, so the exercises' expected answers never move.
//
//   node scripts/make-data.mjs [--seed 11]

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const seedArg = process.argv.indexOf("--seed");
let state = seedArg > -1 ? Number(process.argv[seedArg + 1]) : 11;

function random() {
  // mulberry32
  state = (state + 0x6d2b79f5) | 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
const pick = (list) => list[Math.floor(random() * list.length)];
function weighted(pairs) {
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  let r = random() * total;
  for (const [value, w] of pairs) if ((r -= w) < 0) return value;
  return pairs[pairs.length - 1][0];
}
function lognormal(median, spread) {
  const u = 1 - random();
  const v = random();
  return median * Math.exp(spread * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v));
}

const pad = (n) => String(n).padStart(2, "0");
const day = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const stamp = (d) => `${day(d)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00`;
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const at = (d, h, m) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m));
const weekend = (d) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
function nextWorkday(d) {
  let x = addDays(d, 1);
  while (weekend(x)) x = addDays(x, 1);
  return x;
}

const START = new Date(Date.UTC(2026, 5, 1)); // 1 June 2026
const END = new Date(Date.UTC(2026, 10, 30)); // 30 November 2026, the last day in the data

// ---------------------------------------------------------------- depots
const depots = [
  [1, "Bratislava", "west", "2019-03-01"],
  [2, "Trnava", "west", "2020-09-01"],
  [3, "Nitra", "west", "2021-04-12"],
  [4, "Žilina", "central", "2021-04-12"],
  [5, "Banská Bystrica", "central", "2022-02-01"],
  [6, "Košice", "east", "2022-06-01"],
  [7, "Prešov", "east", "2026-09-01"],
  [8, "Trenčín", "west", "2026-11-16"], // opened two weeks before the data ends, no drivers yet
];
// towns parcels go to, with the depot that delivers there and how much traffic they get
const towns = [
  ["Bratislava", 1, 30], ["Pezinok", 1, 4], ["Senec", 1, 4], ["Malacky", 1, 3],
  ["Trnava", 2, 7], ["Piešťany", 2, 4], ["Hlohovec", 2, 2],
  ["Nitra", 3, 7], ["Komárno", 3, 3], ["Nové Zámky", 3, 3],
  ["Žilina", 4, 8], ["Martin", 4, 4], ["Ružomberok", 4, 2], ["Trenčín", 4, 4],
  ["Banská Bystrica", 5, 6], ["Zvolen", 5, 3], ["Lučenec", 5, 2],
  ["Košice", 6, 10], ["Michalovce", 6, 3], ["Spišská Nová Ves", 6, 3],
  ["Prešov", 7, 6], ["Poprad", 7, 4], ["Bardejov", 7, 2],
]; // prettier-ignore
const depotOfTown = Object.fromEntries(towns.map(([t, d]) => [t, d]));

// ---------------------------------------------------------------- people
const men = ["Peter", "Martin", "Tomáš", "Michal", "Marek", "Juraj", "Andrej", "Lukáš", "Roman", "Patrik", "Daniel", "Filip", "Matej", "Ján", "Richard"];
const women = ["Jana", "Lucia", "Zuzana", "Katarína", "Eva", "Monika", "Ivana", "Simona", "Veronika", "Barbora", "Petra", "Lenka", "Mária", "Tereza", "Natália"];
const surnames = ["Novák", "Horváth", "Kováč", "Varga", "Tóth", "Nagy", "Baláž", "Molnár", "Szabó", "Lukáč", "Polák", "Kollár", "Blaho", "Hudák", "Šimko", "Kráľ", "Mráz", "Bielik", "Oravec", "Kučera"];
const feminine = (s) => (/[aoó]$/.test(s) ? s.slice(0, -1) : s) + "ová";
function person() {
  const woman = random() < 0.5;
  const surname = pick(surnames);
  return `${pick(woman ? women : men)} ${woman ? feminine(surname) : surname}`;
} // prettier-ignore

// ---------------------------------------------------------------- drivers
const drivers = [];
const staffing = { 1: 7, 2: 3, 3: 3, 4: 4, 5: 3, 6: 4, 7: 2, 8: 0 };
const used = new Set();
for (const [depotId] of depots) {
  for (let i = 0; i < staffing[depotId]; i++) {
    let name;
    do name = person(); while (used.has(name));
    used.add(name);
    const opened = new Date(depots[depotId - 1][3] + "T00:00:00Z");
    const hired = addDays(opened, int(0, Math.max(0, Math.round((END - opened) / 86400000) - 20)));
    const vehicle = weighted([["van", 6], ["e-van", 3], ["cargo bike", depotId === 1 ? 2 : 0]]);
    drivers.push({ id: drivers.length + 1, name, depot: depotId, hired: day(hired), vehicle });
  }
}
// one driver in Košice fails a lot more often than everyone else
const careless = drivers.find((d) => d.depot === 6).id;

// ---------------------------------------------------------------- customers
const shopStart = ["Zelená", "Modrá", "Stará", "Malá", "Veselá", "Horská", "Tichá", "Zlatá", "Lesná", "Mestská"];
// all feminine, so the adjectives above agree with them
const shopEnd = ["záhrada", "dielňa", "lekáreň", "pekáreň", "cukráreň", "cyklodielňa", "kaviareň", "drogéria", "galantéria", "predajňa"];
const customers = [];
const homeTowns = towns.map(([t, , w]) => [t, w]);
const usedShops = new Set();
for (let i = 0; i < 260; i++) {
  const business = random() < 0.3;
  let name;
  if (business) {
    do name = `${pick(shopStart)} ${pick(shopEnd)} s.r.o.`; while (usedShops.has(name));
    usedShops.add(name);
  } else name = person();
  const signed = addDays(new Date(Date.UTC(2023, 0, 1)), int(0, Math.round((END - new Date(Date.UTC(2023, 0, 1))) / 86400000)));
  customers.push({ id: i + 1, name, city: weighted(homeTowns), kind: business ? "business" : "private", signed: day(signed), weight: business ? lognormal(14, 0.9) : lognormal(0.8, 0.8) });
} // prettier-ignore
// a few new sign-ups who haven't sent anything yet
for (const c of customers.slice(-6)) {
  c.signed = day(addDays(END, -int(0, 5)));
  c.weight = 0;
}

// ---------------------------------------------------------------- parcels and delivery attempts
const parcels = [];
const attempts = [];
const complaints = [];
const sendersByWeight = customers.filter((c) => c.weight > 0).map((c) => [c, c.weight]);

for (let d = START; d <= END; d = addDays(d, 1)) {
  const month = d.getUTCMonth();
  let volume = 18 + month * 1.5; // slow growth over the half year
  if (weekend(d)) volume *= 0.35;
  if (d >= new Date(Date.UTC(2026, 10, 23))) volume *= 2.2; // Black Friday week
  const count = Math.round(volume * (0.85 + random() * 0.3));
  for (let i = 0; i < count; i++) {
    const customer = weighted(sendersByWeight);
    const created = at(d, int(7, 19), int(0, 59));
    const to = weighted(towns.map(([t, , w]) => [t, w]));
    const express = random() < (customer.kind === "business" ? 0.18 : 0.08);
    let weightKg;
    do weightKg = Math.round(lognormal(2.2, 0.9) * 10) / 10;
    while (weightKg < 0.1 || weightKg > 31.5); // the weight limit is 31.5 kg
    const base = weightKg <= 2 ? 3.9 : weightKg <= 5 ? 4.9 : weightKg <= 10 ? 6.5 : weightKg <= 20 ? 8.9 : 12.9;
    const price = Math.round((base + (express ? 3.5 : 0)) * (customer.kind === "business" ? 0.85 : 1) * 100) / 100;
    const parcel = { id: parcels.length + 1, customer: customer.id, from: depotOfTown[customer.city], to, weightKg, service: express ? "express" : "standard", price, created };
    parcels.push(parcel);

    // last mile: a driver from the depot that covers the destination town
    const depot = depotOfTown[to];
    let crew = drivers.filter((x) => x.depot === depot && x.hired <= day(created));
    if (!crew.length) crew = drivers.filter((x) => x.depot === depot);
    let when = express && created.getUTCHours() < 12 ? created : nextWorkday(created);
    if (!express && random() < 0.25) when = nextWorkday(when); // line haul takes a day longer sometimes
    for (let n = 1; n <= 3; n++) {
      let attemptAt = at(when, int(8, 17), int(0, 59));
      if (attemptAt <= created) attemptAt = new Date(created.getTime() + int(90, 300) * 60000); // same-day express
      if (attemptAt > at(END, 23, 59)) break; // still on its way when the data ends
      const driver = pick(crew);
      let fail = 0.09;
      if (driver.id === careless) fail = 0.3;
      if (depot === 6 && month === 10) fail += 0.06; // Košice was short-staffed in November
      const outcome = random() < fail ? weighted([["not_home", 70], ["wrong_address", 12], ["refused", 8], ["damaged", 10]]) : "delivered";
      attempts.push({ id: attempts.length + 1, parcel: parcel.id, driver: driver.id, at: attemptAt, outcome });
      if (outcome === "damaged") complaints.push({ parcel, reason: "damaged", opened: addDays(attemptAt, int(0, 2)) });
      if (outcome === "delivered" || outcome === "refused" || outcome === "damaged") {
        const days = (attemptAt - created) / 86400000;
        if (outcome === "delivered" && days > 4 && random() < 0.35) complaints.push({ parcel, reason: "late", opened: addDays(attemptAt, int(0, 3)) });
        break;
      }
      when = nextWorkday(when);
      if (outcome === "wrong_address") when = nextWorkday(when);
    }
    if (random() < 0.004) complaints.push({ parcel, reason: pick(["rude driver", "left at the door", "wrong address on label"]), opened: addDays(created, int(2, 6)) });
  }
} // prettier-ignore

// complaints: most get resolved within a few days, some are still open on 30 November
const complaintRows = complaints
  .filter((c) => c.opened <= at(END, 23, 0))
  .sort((a, b) => a.opened - b.opened)
  .map((c, i) => {
    const opened = at(c.opened, int(8, 16), int(0, 59));
    const resolvedAt = addDays(opened, int(1, 12));
    const open = resolvedAt > END || random() < 0.06;
    const refund = c.reason === "damaged" ? Math.min(c.parcel.price * 10, Math.round(int(5, 60) * 100) / 100) : c.reason === "late" && random() < 0.4 ? c.parcel.price : null;
    return { id: i + 1, parcel: c.parcel.id, opened, reason: c.reason, resolved: open ? null : at(resolvedAt, int(8, 16), int(0, 59)), refund: open ? null : refund };
  }); // prettier-ignore

// ---------------------------------------------------------------- SQL
const q = (v) => (v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replaceAll("'", "''")}'`);
function insert(table, columns, rows) {
  const out = [];
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200).map((r) => `(${r.map(q).join(", ")})`);
    out.push(`INSERT INTO ${table} (${columns.join(", ")}) VALUES\n${chunk.join(",\n")};`);
  }
  return out.join("\n");
}

const schema = `-- A small parcel courier, 1 June to 30 November 2026. Made-up data from scripts/make-data.mjs.

CREATE TABLE depots (
  depot_id   INTEGER PRIMARY KEY,
  city       TEXT NOT NULL,
  region     TEXT NOT NULL,          -- west, central, east
  opened_on  TEXT NOT NULL           -- YYYY-MM-DD
);

CREATE TABLE drivers (
  driver_id  INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  depot_id   INTEGER NOT NULL REFERENCES depots(depot_id),
  hired_on   TEXT NOT NULL,
  vehicle    TEXT NOT NULL           -- van, e-van, cargo bike
);

CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  city        TEXT NOT NULL,
  kind        TEXT NOT NULL,         -- business or private
  signed_up   TEXT NOT NULL
);

CREATE TABLE parcels (
  parcel_id   INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
  from_depot  INTEGER NOT NULL REFERENCES depots(depot_id),
  to_city     TEXT NOT NULL,
  weight_kg   REAL NOT NULL,
  service     TEXT NOT NULL,         -- standard or express
  price_eur   REAL NOT NULL,
  created_at  TEXT NOT NULL          -- YYYY-MM-DD HH:MM:SS
);

CREATE TABLE delivery_attempts (
  attempt_id   INTEGER PRIMARY KEY,
  parcel_id    INTEGER NOT NULL REFERENCES parcels(parcel_id),
  driver_id    INTEGER NOT NULL REFERENCES drivers(driver_id),
  attempted_at TEXT NOT NULL,
  outcome      TEXT NOT NULL         -- delivered, not_home, wrong_address, refused, damaged
);

CREATE TABLE complaints (
  complaint_id INTEGER PRIMARY KEY,
  parcel_id    INTEGER NOT NULL REFERENCES parcels(parcel_id),
  opened_at    TEXT NOT NULL,
  reason       TEXT NOT NULL,
  resolved_at  TEXT,                 -- NULL while the complaint is open
  refund_eur   REAL
);
`;

const sql = [
  schema,
  insert("depots", ["depot_id", "city", "region", "opened_on"], depots),
  insert("drivers", ["driver_id", "name", "depot_id", "hired_on", "vehicle"], drivers.map((d) => [d.id, d.name, d.depot, d.hired, d.vehicle])),
  insert("customers", ["customer_id", "name", "city", "kind", "signed_up"], customers.map((c) => [c.id, c.name, c.city, c.kind, c.signed])),
  insert("parcels", ["parcel_id", "customer_id", "from_depot", "to_city", "weight_kg", "service", "price_eur", "created_at"], parcels.map((p) => [p.id, p.customer, p.from, p.to, p.weightKg, p.service, p.price, stamp(p.created)])),
  insert("delivery_attempts", ["attempt_id", "parcel_id", "driver_id", "attempted_at", "outcome"], attempts.map((a) => [a.id, a.parcel, a.driver, stamp(a.at), a.outcome])),
  insert("complaints", ["complaint_id", "parcel_id", "opened_at", "reason", "resolved_at", "refund_eur"], complaintRows.map((c) => [c.id, c.parcel, stamp(c.opened), c.reason, c.resolved && stamp(c.resolved), c.refund])),
].join("\n\n") + "\n"; // prettier-ignore

const out = fileURLToPath(new URL("../src/data/courier.sql", import.meta.url));
writeFileSync(out, sql);
console.log(
  `depots ${depots.length}, drivers ${drivers.length}, customers ${customers.length}, parcels ${parcels.length}, ` +
    `attempts ${attempts.length}, complaints ${complaintRows.length} -> ${(sql.length / 1024).toFixed(0)} KB`,
);
