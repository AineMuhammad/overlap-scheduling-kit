import { expect, test } from "@playwright/test";
import { cellIn, createEvent, dragPaint, expectSaved, heatmap, join, paintGrid, selectedCells } from "./helpers/flows";

test("a participant paints availability by dragging, and it persists", async ({ page }) => {
  const { sharePath } = await createEvent(page, { title: "Team lunch" });
  await join(page, sharePath, "Ana");

  const grid = paintGrid(page);
  // A rectangle from day 1 / 9:00 to day 2 / 9:30 covers four slots.
  await dragPaint(page, cellIn(grid, 0, 0), cellIn(grid, 1, 1));
  await expect(selectedCells(grid)).toHaveCount(4);
  await expectSaved(page);

  // Dragging from a selected cell erases.
  await dragPaint(page, cellIn(grid, 1, 0), cellIn(grid, 1, 1));
  await expect(selectedCells(grid)).toHaveCount(2);
  await expectSaved(page);

  await page.reload();
  await expect(selectedCells(paintGrid(page))).toHaveCount(2);
  await expect(cellIn(heatmap(page), 0, 0)).toHaveAttribute("aria-label", /1 of 1 available/);
  await expect(page.getByText("Responding as Ana")).toBeVisible();
});

test("keyboard users can mark times with arrows and Space", async ({ page }) => {
  const { sharePath } = await createEvent(page, { title: "Keyboard check" });
  await join(page, sharePath, "Kai");
  const grid = paintGrid(page);
  await cellIn(grid, 0, 0).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(cellIn(grid, 0, 1)).toHaveAttribute("aria-selected", "true");
  await expectSaved(page);
});

test("names are unique per event", async ({ page, browser }) => {
  const { sharePath } = await createEvent(page, { title: "Name clash" });
  await join(page, sharePath, "Ana Lima");

  const other = await browser.newContext({ timezoneId: "America/New_York", locale: "en-US" });
  const second = await other.newPage();
  await second.goto(sharePath);
  await second.getByLabel("Your name").fill("  ana lima ");
  await second.getByRole("button", { name: "Continue" }).click();
  await expect(second.getByText(/already responded/)).toBeVisible();
  await other.close();
});

test("a participant can sign out and remove their own response", async ({ page }) => {
  const { sharePath } = await createEvent(page, { title: "Leaving" });
  await join(page, sharePath, "Temp");
  await page.getByRole("button", { name: "Not you?" }).click();
  await expect(page.getByLabel("Your name")).toBeVisible();
  await expect(page.getByRole("list", { name: "Responses" })).toContainText("Temp");

  await join(page, sharePath, "Temp 2");
  await page.getByRole("button", { name: "Remove me" }).click();
  await page.getByRole("button", { name: "Delete my response" }).click();
  await expect(page.getByLabel("Your name")).toBeVisible();
  await expect(page.getByRole("list", { name: "Responses" })).not.toContainText("Temp 2");
});
