import { expect, type Page, test } from "@playwright/test";

async function type(page: Page, sql: string) {
  const editor = page.getByLabel("SQL query");
  await editor.fill(sql);
  await editor.press("Control+Enter");
}

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Where are the depots?");
});

test("solving an exercise is remembered", async ({ page }) => {
  await expect(page.locator("#progress")).toHaveText("0 of 27 solved");
  await type(page, "SELECT city, region, opened_on FROM depots");
  await expect(page.getByRole("status")).toContainText("Correct");
  await expect(page.locator("#progress")).toHaveText("1 of 27 solved");
  await expect(page.getByRole("table")).toContainText("Trenčín");

  // a returning visitor lands on the first exercise they haven't solved, and their queries are still there
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Heavy and in a hurry");
  await expect(page.locator(".nav-item.done")).toHaveCount(1);
  await page.getByRole("link", { name: /Where are the depots/ }).click();
  await expect(page.getByLabel("SQL query")).toHaveValue("SELECT city, region, opened_on FROM depots");
});

test("a wrong answer says what's wrong", async ({ page }) => {
  await page.goto("./#/empty-depot");
  await type(page, "SELECT d.city FROM depots d JOIN drivers dr ON dr.depot_id = d.depot_id WHERE dr.driver_id IS NULL");
  const verdict = page.getByRole("status");
  await expect(verdict).toContainText("Not yet");
  await expect(verdict).toContainText("an inner join where a LEFT JOIN is needed?");

  await page.getByRole("button", { name: "Hint" }).click();
  await expect(page.getByText("A LEFT JOIN keeps them")).toBeVisible();
});

test("SQL errors are explained", async ({ page }) => {
  await type(page, "SELECT cty FROM depots");
  await expect(page.getByRole("status")).toContainText("no such column: cty. Check the spelling");
});

test("exercises can't change the data, the sandbox can", async ({ page }) => {
  await type(page, "DELETE FROM depots");
  await expect(page.getByRole("status")).toContainText("read-only");

  await page.getByRole("link", { name: "Sandbox" }).click();
  await type(page, "DELETE FROM depots WHERE region = 'west'; SELECT COUNT(*) AS left_over FROM depots");
  await expect(page.getByRole("table")).toContainText("left_over4"); // 8 depots, 4 of them in the west
  await page.getByRole("button", { name: "Reset data" }).click();
  await type(page, "SELECT COUNT(*) FROM depots");
  await expect(page.getByRole("table")).toContainText("8");

  await page.goto("./#/depots");
  await type(page, "SELECT city, region, opened_on FROM depots");
  await expect(page.getByRole("status")).toContainText("Correct");
});

test("clicking a column name types it", async ({ page }) => {
  await page.getByLabel("SQL query").fill("SELECT ");
  await page.locator("#schema details").filter({ hasText: "depots" }).first().locator("summary").click();
  await page.getByRole("button", { name: "region", exact: true }).first().click();
  await expect(page.getByLabel("SQL query")).toHaveValue("SELECT region");
});

test("a runaway join doesn't hang the page", async ({ page }) => {
  await page.goto("./#/driver-depots");
  await type(page, "SELECT * FROM parcels, delivery_attempts");
  await expect(page.getByRole("status")).toContainText("missing its ON condition");
  await expect(page.locator(".meta")).toContainText("more than 10,000 rows");
});

test("phone: exercises are picked from a list @phone", async ({ page }) => {
  await page.getByLabel("Exercise", { exact: true }).selectOption("hired-2025");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Last year's hires");
  await type(page, "SELECT name, hired_on FROM drivers WHERE hired_on LIKE '2025%' ORDER BY hired_on");
  await expect(page.getByRole("status")).toContainText("Correct");
});
