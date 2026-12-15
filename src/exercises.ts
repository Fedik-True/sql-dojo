export interface Exercise {
  id: string;
  chapter: string;
  title: string;
  /** What to find. `backticks` become code. */
  task: string;
  /** Whether the order of rows is part of the answer. */
  ordered: boolean;
  hint: string;
  solution: string;
}

export const TODAY = "1 December 2026";

export const exercises: Exercise[] = [
  // ------------------------------------------------------------------ 1
  {
    id: "depots",
    chapter: "Looking at data",
    title: "Where are the depots?",
    task: "List every depot: `city`, `region` and `opened_on`.",
    ordered: false,
    hint: "SELECT the three columns FROM depots. The order of the columns matters, the order of the rows doesn't.",
    solution: "SELECT city, region, opened_on\nFROM depots;",
  },
  {
    id: "heavy-express",
    chapter: "Looking at data",
    title: "Heavy and in a hurry",
    task: "Express parcels that weigh more than 10 kg: `parcel_id` and `weight_kg`.",
    ordered: false,
    hint: "Two conditions in WHERE, joined with AND. The service is stored as the text 'express'.",
    solution: "SELECT parcel_id, weight_kg\nFROM parcels\nWHERE service = 'express' AND weight_kg > 10;",
  },
  {
    id: "hired-2025",
    chapter: "Looking at data",
    title: "Last year's hires",
    task: "Drivers hired during 2025: `name` and `hired_on`, earliest first.",
    ordered: true,
    hint: "Dates are stored as text like '2025-04-16', so they sort and compare correctly as strings. Try BETWEEN '2025-01-01' AND '2025-12-31', or LIKE '2025-%'.",
    solution: "SELECT name, hired_on\nFROM drivers\nWHERE hired_on BETWEEN '2025-01-01' AND '2025-12-31'\nORDER BY hired_on;",
  },
  {
    id: "destinations",
    chapter: "Looking at data",
    title: "Where do parcels go?",
    task: "Every town parcels are sent to (`to_city`), each one once, in alphabetical order.",
    ordered: true,
    hint: "SELECT DISTINCT removes repeated rows. Then ORDER BY.",
    solution: "SELECT DISTINCT to_city\nFROM parcels\nORDER BY to_city;",
  },
  {
    id: "heaviest",
    chapter: "Looking at data",
    title: "The five heaviest",
    task: "The five heaviest parcels: `parcel_id` and `weight_kg`, heaviest first.",
    ordered: true,
    hint: "ORDER BY ... DESC, then LIMIT.",
    solution: "SELECT parcel_id, weight_kg\nFROM parcels\nORDER BY weight_kg DESC\nLIMIT 5;",
  },

  // ------------------------------------------------------------------ 2
  {
    id: "count-parcels",
    chapter: "Counting and grouping",
    title: "How many parcels?",
    task: "How many parcels did the courier carry in total? One row with one number.",
    ordered: false,
    hint: "COUNT(*) counts rows.",
    solution: "SELECT COUNT(*)\nFROM parcels;",
  },
  {
    id: "per-service",
    chapter: "Counting and grouping",
    title: "Standard or express",
    task: "For each `service`: the number of parcels and their average price rounded to cents. Columns: `service`, `parcels`, `avg_price`.",
    ordered: false,
    hint: "GROUP BY service, then COUNT(*) and ROUND(AVG(price_eur), 2). Use AS to name the columns.",
    solution:
      "SELECT service, COUNT(*) AS parcels, ROUND(AVG(price_eur), 2) AS avg_price\nFROM parcels\nGROUP BY service;",
  },
  {
    id: "busy-customers",
    chapter: "Counting and grouping",
    title: "The biggest senders",
    task: "Customers who sent more than 100 parcels: their `name` and the number of parcels, most first. Customers with the same number go in alphabetical order.",
    ordered: true,
    hint: "Join parcels to customers, GROUP BY the customer, and filter the groups with HAVING COUNT(*) > 100. WHERE can't see COUNT because it runs before grouping.",
    solution:
      "SELECT c.name, COUNT(*) AS parcels\nFROM parcels p\nJOIN customers c ON c.customer_id = p.customer_id\nGROUP BY c.customer_id\nHAVING COUNT(*) > 100\nORDER BY parcels DESC, c.name;",
  },
  {
    id: "monthly-revenue",
    chapter: "Counting and grouping",
    title: "Money per month",
    task: "Revenue per month: the month as `YYYY-MM` and the sum of `price_eur` rounded to cents, in calendar order.",
    ordered: true,
    hint: "strftime('%Y-%m', created_at) turns a timestamp into its month. Group by that.",
    solution:
      "SELECT strftime('%Y-%m', created_at) AS month, ROUND(SUM(price_eur), 2) AS revenue\nFROM parcels\nGROUP BY month\nORDER BY month;",
  },

  // ------------------------------------------------------------------ 3
  {
    id: "driver-depots",
    chapter: "Joining tables",
    title: "Who works where",
    task: "Every driver with the city of their depot: `name`, `city`.",
    ordered: false,
    hint: "drivers has depot_id, depots has the city. JOIN depots ON depots.depot_id = drivers.depot_id.",
    solution: "SELECT dr.name, d.city\nFROM drivers dr\nJOIN depots d ON d.depot_id = dr.depot_id;",
  },
  {
    id: "black-friday-bratislava",
    chapter: "Joining tables",
    title: "Black Friday in Bratislava",
    task: "Parcels sent to Bratislava on 27 November 2026, with the name of the customer who sent them: `parcel_id`, `name`.",
    ordered: false,
    hint: "created_at includes the time, so compare only the date: date(created_at) = '2026-11-27'.",
    solution:
      "SELECT p.parcel_id, c.name\nFROM parcels p\nJOIN customers c ON c.customer_id = p.customer_id\nWHERE p.to_city = 'Bratislava' AND date(p.created_at) = '2026-11-27';",
  },
  {
    id: "empty-depot",
    chapter: "Joining tables",
    title: "A depot without drivers",
    task: "Which depots have no drivers yet? Their `city`.",
    ordered: false,
    hint: "An inner join drops depots without drivers. A LEFT JOIN keeps them and fills the driver columns with NULL, which you can find with IS NULL.",
    solution:
      "SELECT d.city\nFROM depots d\nLEFT JOIN drivers dr ON dr.depot_id = d.depot_id\nWHERE dr.driver_id IS NULL;",
  },
  {
    id: "success-rate",
    chapter: "Joining tables",
    title: "Which depot struggles?",
    task: "For each depot: `city` and the percentage of delivery attempts that ended as 'delivered', rounded to two decimals. Worst first.",
    ordered: true,
    hint: "Attempts know the driver, drivers know the depot: two joins. In SQLite a comparison is 1 or 0, so SUM(outcome = 'delivered') counts the successes. Multiply by 100.0, not 100, or the division is done in whole numbers.",
    solution:
      "SELECT d.city, ROUND(100.0 * SUM(a.outcome = 'delivered') / COUNT(*), 2) AS delivered_pct\nFROM delivery_attempts a\nJOIN drivers dr ON dr.driver_id = a.driver_id\nJOIN depots d ON d.depot_id = dr.depot_id\nGROUP BY d.depot_id\nORDER BY delivered_pct;",
  },

  // ------------------------------------------------------------------ 4
  {
    id: "open-complaints",
    chapter: "NULL and CASE",
    title: "Forgotten complaints",
    task: `Complaints that are still open and were opened before 1 November 2026: \`complaint_id\`, \`opened_at\`, \`reason\`, oldest first.`,
    ordered: true,
    hint: "An open complaint has no resolved_at. NULL is never equal to anything, not even NULL, so = NULL finds nothing; use IS NULL.",
    solution:
      "SELECT complaint_id, opened_at, reason\nFROM complaints\nWHERE resolved_at IS NULL AND opened_at < '2026-11-01'\nORDER BY opened_at;",
  },
  {
    id: "never-sent",
    chapter: "NULL and CASE",
    title: "Signed up, never sent",
    task: "Customers who have never sent a parcel: `name` and `signed_up`.",
    ordered: false,
    hint: "LEFT JOIN parcels and keep the customers where the parcel side is NULL. NOT EXISTS works too.",
    solution:
      "SELECT c.name, c.signed_up\nFROM customers c\nLEFT JOIN parcels p ON p.customer_id = c.customer_id\nWHERE p.parcel_id IS NULL;",
  },
  {
    id: "weight-classes",
    chapter: "NULL and CASE",
    title: "Light, medium, heavy",
    task: "Count parcels by weight class: 'light' under 2 kg, 'medium' from 2 kg to under 10 kg, 'heavy' 10 kg and more. Columns: `class`, `parcels`.",
    ordered: false,
    hint: "CASE WHEN weight_kg < 2 THEN 'light' WHEN ... END gives each parcel its class. Group by it.",
    solution:
      "SELECT CASE\n         WHEN weight_kg < 2 THEN 'light'\n         WHEN weight_kg < 10 THEN 'medium'\n         ELSE 'heavy'\n       END AS class,\n       COUNT(*) AS parcels\nFROM parcels\nGROUP BY class;",
  },
  {
    id: "refunds",
    chapter: "NULL and CASE",
    title: "What complaints cost",
    task: "Total refunds per complaint `reason`, with 0 (not NULL) for reasons where nothing was refunded. Columns: `reason`, `refunded`.",
    ordered: false,
    hint: "SUM ignores NULLs, and the SUM of nothing but NULLs is NULL. COALESCE(x, 0) turns a NULL into 0.",
    solution: "SELECT reason, COALESCE(SUM(refund_eur), 0) AS refunded\nFROM complaints\nGROUP BY reason;",
  },

  // ------------------------------------------------------------------ 5
  {
    id: "second-tries",
    chapter: "Subqueries and CTEs",
    title: "Second tries",
    task: "Parcels that needed more than one delivery attempt: `parcel_id` and the number of `attempts`.",
    ordered: false,
    hint: "Group delivery_attempts by parcel and keep the groups with HAVING COUNT(*) > 1.",
    solution:
      "SELECT parcel_id, COUNT(*) AS attempts\nFROM delivery_attempts\nGROUP BY parcel_id\nHAVING COUNT(*) > 1;",
  },
  {
    id: "above-average",
    chapter: "Subqueries and CTEs",
    title: "Above average",
    task: "Customers whose average parcel price is higher than the average price of all parcels: `name` and their average rounded to cents.",
    ordered: false,
    hint: "The overall average is one number: (SELECT AVG(price_eur) FROM parcels). Compare each customer's AVG with it in HAVING. Compare the unrounded averages; round only what you show.",
    solution:
      "SELECT c.name, ROUND(AVG(p.price_eur), 2) AS avg_price\nFROM parcels p\nJOIN customers c ON c.customer_id = p.customer_id\nGROUP BY c.customer_id\nHAVING AVG(p.price_eur) > (SELECT AVG(price_eur) FROM parcels);",
  },
  {
    id: "in-transit",
    chapter: "Subqueries and CTEs",
    title: "Still on the way",
    task: "Parcels without a single delivery attempt: `parcel_id` and `created_at`.",
    ordered: false,
    hint: "WHERE NOT EXISTS (SELECT 1 FROM delivery_attempts a WHERE a.parcel_id = p.parcel_id).",
    solution:
      "SELECT p.parcel_id, p.created_at\nFROM parcels p\nWHERE NOT EXISTS (\n  SELECT 1 FROM delivery_attempts a WHERE a.parcel_id = p.parcel_id\n);",
  },
  {
    id: "delivery-days",
    chapter: "Subqueries and CTEs",
    title: "How long does it take?",
    task: "For each `service`: the average number of days from handing a parcel in (`created_at`) to its successful delivery, rounded to one decimal. Columns: `service`, `avg_days`.",
    ordered: false,
    hint: "julianday(later) - julianday(earlier) is the difference in days. Only attempts with outcome 'delivered' count; a WITH (CTE) that picks those first keeps the query readable.",
    solution:
      "WITH delivered AS (\n  SELECT parcel_id, attempted_at\n  FROM delivery_attempts\n  WHERE outcome = 'delivered'\n)\nSELECT p.service,\n       ROUND(AVG(julianday(d.attempted_at) - julianday(p.created_at)), 1) AS avg_days\nFROM parcels p\nJOIN delivered d ON d.parcel_id = p.parcel_id\nGROUP BY p.service;",
  },

  // ------------------------------------------------------------------ 6
  {
    id: "driver-rank",
    chapter: "Window functions",
    title: "Best driver in each depot",
    task: "Rank the drivers within their depot by successful deliveries: `city`, `name`, `delivered`, `place` (1 for the most). Drivers with the same number share a place.",
    ordered: false,
    hint: "Count the deliveries per driver first (a CTE), then RANK() OVER (PARTITION BY city ORDER BY delivered DESC). RANK gives ties the same place; ROW_NUMBER wouldn't.",
    solution:
      "WITH per_driver AS (\n  SELECT d.city, dr.name, COUNT(*) AS delivered\n  FROM delivery_attempts a\n  JOIN drivers dr ON dr.driver_id = a.driver_id\n  JOIN depots d ON d.depot_id = dr.depot_id\n  WHERE a.outcome = 'delivered'\n  GROUP BY dr.driver_id\n)\nSELECT city, name, delivered,\n       RANK() OVER (PARTITION BY city ORDER BY delivered DESC) AS place\nFROM per_driver;",
  },
  {
    id: "running-total",
    chapter: "Window functions",
    title: "November, day by day",
    task: "Every day of November 2026 with parcels: the `day`, the parcels handed in that day, and the running total since 1 November. In date order.",
    ordered: true,
    hint: "Group by date(created_at) in a CTE, then SUM(parcels) OVER (ORDER BY day).",
    solution:
      "WITH daily AS (\n  SELECT date(created_at) AS day, COUNT(*) AS parcels\n  FROM parcels\n  WHERE created_at >= '2026-11-01'\n  GROUP BY day\n)\nSELECT day, parcels, SUM(parcels) OVER (ORDER BY day) AS running_total\nFROM daily\nORDER BY day;",
  },
  {
    id: "latest-parcel",
    chapter: "Window functions",
    title: "Most recent parcel",
    task: "For each business customer, their most recent parcel: `name`, `parcel_id`, `created_at`.",
    ordered: false,
    hint: "ROW_NUMBER() OVER (PARTITION BY customer ORDER BY created_at DESC) numbers each customer's parcels from the newest. Keep number 1.",
    solution:
      "WITH numbered AS (\n  SELECT c.name, p.parcel_id, p.created_at,\n         ROW_NUMBER() OVER (PARTITION BY c.customer_id ORDER BY p.created_at DESC) AS n\n  FROM parcels p\n  JOIN customers c ON c.customer_id = p.customer_id\n  WHERE c.kind = 'business'\n)\nSELECT name, parcel_id, created_at\nFROM numbered\nWHERE n = 1;",
  },
  {
    id: "month-change",
    chapter: "Window functions",
    title: "Growing or not?",
    task: "Parcels per month and the change against the month before: `month` (YYYY-MM), `parcels`, `change`. The first month has no month before it, so its change is NULL. In calendar order.",
    ordered: true,
    hint: "LAG(parcels) OVER (ORDER BY month) is the previous row's value.",
    solution:
      "WITH monthly AS (\n  SELECT strftime('%Y-%m', created_at) AS month, COUNT(*) AS parcels\n  FROM parcels\n  GROUP BY month\n)\nSELECT month, parcels, parcels - LAG(parcels) OVER (ORDER BY month) AS change\nFROM monthly\nORDER BY month;",
  },

  // ------------------------------------------------------------------ 7
  {
    id: "worst-driver",
    chapter: "Putting it together",
    title: "Who fails the most?",
    task: "Among drivers with at least 100 delivery attempts, the one with the highest share of attempts that didn't end in 'delivered': `name`, `city`, `attempts`, `failed_pct` rounded to one decimal. One row.",
    ordered: true,
    hint: "Group attempts by driver, keep drivers with HAVING COUNT(*) >= 100, order by the failed share and take the first. outcome <> 'delivered' is 1 for a failed attempt.",
    solution:
      "SELECT dr.name, d.city, COUNT(*) AS attempts,\n       ROUND(100.0 * SUM(a.outcome <> 'delivered') / COUNT(*), 1) AS failed_pct\nFROM delivery_attempts a\nJOIN drivers dr ON dr.driver_id = a.driver_id\nJOIN depots d ON d.depot_id = dr.depot_id\nGROUP BY dr.driver_id\nHAVING COUNT(*) >= 100\nORDER BY failed_pct DESC\nLIMIT 1;",
  },
  {
    id: "kosice-november",
    chapter: "Putting it together",
    title: "What happened in Košice?",
    task: "Košice delivers worse than the other depots. Was it always like that? For Košice only: each month (`YYYY-MM`), the number of `attempts` and the `failed_pct` rounded to one decimal, in calendar order.",
    ordered: true,
    hint: "Filter by the depot's city, group by strftime('%Y-%m', attempted_at). Look at the last month.",
    solution:
      "SELECT strftime('%Y-%m', a.attempted_at) AS month, COUNT(*) AS attempts,\n       ROUND(100.0 * SUM(a.outcome <> 'delivered') / COUNT(*), 1) AS failed_pct\nFROM delivery_attempts a\nJOIN drivers dr ON dr.driver_id = a.driver_id\nJOIN depots d ON d.depot_id = dr.depot_id\nWHERE d.city = 'Košice'\nGROUP BY month\nORDER BY month;",
  },
];

export const chapters = [...new Set(exercises.map((e) => e.chapter))];
