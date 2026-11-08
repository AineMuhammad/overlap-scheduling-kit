import { expect, test } from "@playwright/test";
import { cellIn, createEvent, dragPaint, heatmap, join, paintGrid } from "./helpers/flows";

test("the heatmap updates live for other viewers over SSE", async ({ page, browser }) => {
  const { sharePath, adminPath } = await createEvent(page, { title: "Live sync" });

  // The organizer watches the admin page; another person watches the share page.
  const watcherContext = await browser.newContext({ timezoneId: "America/New_York", locale: "en-US" });
  const watcher = await watcherContext.newPage();
  await watcher.goto(sharePath);
  await expect(watcher.getByText("Live", { exact: true })).toBeVisible();
  await expect(cellIn(heatmap(watcher), 0, 0)).toHaveAttribute("aria-label", /0 of 0 available/);

  const participantContext = await browser.newContext({ timezoneId: "America/New_York", locale: "en-US" });
  const participant = await participantContext.newPage();
  await join(participant, sharePath, "Rosa");
  await dragPaint(participant, cellIn(paintGrid(participant), 0, 0), cellIn(paintGrid(participant), 0, 1));

  // No reloads: both pages receive the change.
  await expect(cellIn(heatmap(watcher), 0, 0)).toHaveAttribute("aria-label", /1 of 1 available/);
  await expect(watcher.getByRole("list", { name: "Responses" })).toContainText("Rosa");
  await expect(watcher.getByText("1 person has responded.")).toBeVisible();

  await page.goto(adminPath);
  await expect(cellIn(heatmap(page), 0, 1)).toHaveAttribute("aria-label", /1 of 1 available/);
  await dragPaint(participant, cellIn(paintGrid(participant), 0, 1), cellIn(paintGrid(participant), 0, 1));
  await expect(cellIn(heatmap(page), 0, 1)).toHaveAttribute("aria-label", /0 of 1 available/);

  await watcherContext.close();
  await participantContext.close();
});
