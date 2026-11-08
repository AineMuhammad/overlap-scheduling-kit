import { expect, test, type Locator, type Page } from "@playwright/test";
import { cellIn, createEvent, expectSaved, fitsWidth, heatmap, join, paintGrid, selectedCells } from "./helpers/flows";

// Tokyo sees a New York morning as late night into the next day: the longest labels.
test.use({ timezoneId: "Asia/Tokyo" });

/** A real touch drag via the Chrome DevTools Protocol, which produces touch pointer events. */
async function touchDrag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const point = (box: typeof a) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(a)] });
  for (let i = 1; i <= 8; i++) {
    const x = point(a).x + ((point(b).x - point(a).x) * i) / 8;
    const y = point(a).y + ((point(b).y - point(a).y) * i) / 8;
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await client.detach();
}

test("on a 375px touch screen, a finger drag paints availability without scrolling", async ({ page }) => {
  const { sharePath } = await createEvent(page, { title: "Phone friendly", timeZone: "America/New_York" });
  expect(await fitsWidth(page, 375)).toBe(true);

  await join(page, sharePath, "Mobile Mo");
  const grid = paintGrid(page);
  const scrollBefore = await page.evaluate(() => window.scrollY);
  // Columns 1 and 2 hold 00:00–00:30 (end of one New York morning) and 23:00–23:30 (start of the next).
  await touchDrag(page, cellIn(grid, 1, 0), cellIn(grid, 2, 3));
  await expect(selectedCells(grid)).toHaveCount(8);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
  await expectSaved(page);

  // A quick tap toggles a single cell off.
  await cellIn(grid, 1, 0).tap();
  await expect(selectedCells(grid)).toHaveCount(7);

  // The group view is a tab on small screens.
  await page.getByRole("tab", { name: /Group/ }).click();
  await expect(heatmap(page)).toBeVisible();
  await cellIn(heatmap(page), 2, 0).tap();
  await expect(page.getByTestId("slot-details")).toContainText("1 of 1 available");
  // Best times now span midnight ("…11:00 PM – Wed, …12:00 AM") and must still wrap within the screen.
  await expect(page.getByRole("list", { name: "Best times" })).toBeVisible();
  expect(await fitsWidth(page, 375)).toBe(true);
  await page.goto(page.url().replace(/\/e\/.*/, "/"));
  expect(await fitsWidth(page, 375)).toBe(true);
});
