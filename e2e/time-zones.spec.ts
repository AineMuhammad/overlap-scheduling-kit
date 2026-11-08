import { expect, test } from "@playwright/test";
import { insertEvent } from "./helpers/db";
import { cellIn, createEvent, heatmap } from "./helpers/flows";

test.describe("viewers in London", () => {
  test.use({ timezoneId: "Europe/London" });

  test("see a New York event shift by an hour when the US changes clocks first", async ({ page }) => {
    // US clocks spring forward on 8 March 2026; the UK waits until 29 March.
    const { sharePath } = await insertEvent({
      title: "DST week",
      timeZone: "America/New_York",
      startDate: "2026-03-06",
      endDate: "2026-03-10",
      dayStartMinutes: 9 * 60,
      dayEndMinutes: 10 * 60,
      slotMinutes: 30,
      durationMinutes: 30,
    });
    await page.goto(sharePath);
    await expect(page.getByLabel("Showing times in")).toHaveValue("Europe/London");

    const grid = heatmap(page);
    const labels = await grid.locator("[data-slot]").evaluateAll((cells) => cells.map((c) => c.getAttribute("aria-label")));
    expect(labels).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^Fri, Mar 6, 2:00 PM GMT/),
        expect.stringMatching(/^Sat, Mar 7, 2:30 PM GMT/),
        expect.stringMatching(/^Sun, Mar 8, 1:00 PM GMT/),
        expect.stringMatching(/^Tue, Mar 10, 1:30 PM GMT/),
      ]),
    );
    // Rows 1:00, 1:30, 2:00, 2:30 PM; each day fills two of them.
    await expect(grid.getByRole("rowheader")).toHaveText(["1:00 PM", "1:30 PM", "2:00 PM", "2:30 PM"]);
  });
});

test("each viewer sees the grid in their own zone and can switch zones", async ({ page, browser }) => {
  const { sharePath } = await createEvent(page, { title: "Around the world", from: "9:00 AM", to: "10:00 AM" });

  const tokyo = await browser.newContext({ timezoneId: "Asia/Tokyo", locale: "en-US" });
  const tokyoPage = await tokyo.newPage();
  await tokyoPage.goto(sharePath);
  // 9:00 in New York is 23:00 (EST) or 22:00 (EDT) in Tokyo.
  await expect(cellIn(heatmap(tokyoPage), 0, 0)).toHaveAttribute("aria-label", /(11|10):00 PM GMT\+9/);

  await tokyoPage.getByLabel("Showing times in").selectOption("America/New_York");
  await expect(heatmap(tokyoPage).locator("[data-slot]").first()).toHaveAttribute("aria-label", /9:00 AM E[SD]T/);
  await tokyoPage.getByRole("button", { name: "Use my zone" }).click();
  await expect(tokyoPage.getByLabel("Showing times in")).toHaveValue("Asia/Tokyo");
  await tokyo.close();
});
