import { expect, type Locator, type Page } from "@playwright/test";

export type CreatedEvent = { adminPath: string; sharePath: string };

/** Creates an event through the home page form and returns its links. */
export async function createEvent(
  page: Page,
  {
    title,
    from = "9:00 AM",
    to = "11:00 AM",
    slot = "30 min",
    length = "1 hr",
    timeZone,
  }: { title: string; from?: string; to?: string; slot?: string; length?: string; timeZone?: string },
): Promise<CreatedEvent> {
  await page.goto("/");
  await page.getByLabel("What are you scheduling?").fill(title);
  await page.getByLabel("Earliest").selectOption({ label: from });
  await page.getByLabel("Latest").selectOption({ label: to });
  await page.locator("label").filter({ hasText: new RegExp(`^${slot}$`) }).click();
  await page.getByLabel("Meeting length").selectOption({ label: length });
  if (timeZone) await page.getByLabel("Your time zone").selectOption(timeZone);
  await page.getByRole("button", { name: "Create event" }).click();
  await page.waitForURL(/\/manage\/[\w-]{43}\?created=1$/);
  const sharePath = new URL(await page.getByLabel("Participant link").inputValue()).pathname;
  return { adminPath: new URL(page.url()).pathname, sharePath };
}

export async function join(page: Page, sharePath: string, name: string): Promise<void> {
  await page.goto(sharePath);
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(paintGrid(page)).toBeVisible();
}

export const paintGrid = (page: Page) => page.getByRole("grid", { name: /Your availability/ });
export const heatmap = (page: Page) => page.getByRole("grid", { name: /Group availability/ });

export const cellIn = (grid: Locator, col: number, row: number) => grid.locator(`[data-col="${col}"][data-row="${row}"]`);

/** Click-and-drag with the mouse from one cell to another. */
export async function dragPaint(page: Page, from: Locator, to: Locator): Promise<void> {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}

export async function expectSaved(page: Page): Promise<void> {
  await expect(page.locator('[data-save-status="saved"]')).toBeVisible();
}

export const selectedCells = (grid: Locator) => grid.locator('[role="gridcell"][aria-selected="true"]');

/** True when nothing is wider than the device: mobile emulation would otherwise zoom out to fit. */
export async function fitsWidth(page: Page, width: number): Promise<boolean> {
  return page.evaluate((max) => document.documentElement.scrollWidth <= max, width);
}
