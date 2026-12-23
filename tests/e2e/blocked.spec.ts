import { existsSync } from "node:fs";
import ready from "../../public/areas/index.json" with { type: "json" };
import { expect, test } from "@playwright/test";

/** Runs against a server that can reach no map server, no school list, nothing (see block-maps.mjs). */
test("the block is real: a school that is not ready-made can't be fetched", async ({ request }) => {
  const res = await request.get("/api/area/010000500870");
  expect(res.status()).toBe(502);
  expect(await res.json()).toEqual({ error: "schools" });
});

test("the front page walk works", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Walk to school" }).click();
  await expect(page.getByTestId("result")).toHaveAttribute("data-kind", "dry-found", { timeout: 10_000 });
});

for (const s of ready)
  test(`ready-made school opens with a walk, a plan and a letter: ${s.name}, ${s.state}`, async ({ page }) => {
    expect(existsSync(`public/areas/${s.id}.json`)).toBe(true);
    const asked: string[] = [];
    page.on("request", (r) => r.url().includes("/api/") && asked.push(r.url()));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/school/${s.id}`);
    await expect(page.getByTestId("result")).toBeVisible();
    await page.goto(`/plan/${s.id}`);
    await expect(page.getByLabel("Name 1")).toBeVisible();
    await page.goto(`/letter/${s.id}`);
    await expect(page.getByRole("textbox", { name: /Your letter/ })).toHaveValue(/Dear /);
    expect(asked).toEqual([]);
  });

test("search says the list is down, and still finds the ready-made schools", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Walk to school" }).click();
  await page.getByRole("button", { name: "Try your school" }).click();
  await page.getByLabel("School name and city").fill("Bel Aire Napa");
  await expect(page.getByText("The federal school list isn’t answering")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByText("These schools are saved on this site")).toBeVisible();
  await page.getByRole("link", { name: /Bel Aire Park/ }).click();
  await expect(page.getByTestId("result")).toBeVisible();
});

test("any other school gets a plain reason and a Try again button, never a guess", async ({ page }) => {
  await page.goto("/school/010000500870");
  await expect(page.getByRole("alert").filter({ hasText: /isn’t answering right now/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("result")).toHaveCount(0);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 20_000 });
});
