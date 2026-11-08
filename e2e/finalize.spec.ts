import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { cellIn, createEvent, dragPaint, expectSaved, join, paintGrid } from "./helpers/flows";

test("the organizer picks the best time, and everyone can add it to their calendar", async ({ page, browser }) => {
  const { sharePath, adminPath } = await createEvent(page, { title: "Launch retro" });

  const people = await browser.newContext({ timezoneId: "Europe/Berlin", locale: "en-US" });
  const ana = await people.newPage();
  await join(ana, sharePath, "Ana");
  await dragPaint(ana, cellIn(paintGrid(ana), 0, 0), cellIn(paintGrid(ana), 0, 3));
  await expectSaved(ana);

  await page.goto(adminPath);
  const best = page.getByRole("list", { name: "Best times" }).getByRole("button").first();
  await expect(best).toContainText("1/1");
  await best.click();
  await expect(page.getByTestId("pick-bar")).toContainText("1 of 1 available for the whole meeting");
  await page.getByRole("button", { name: "Confirm final time" }).click();

  const final = page.getByTestId("final-time");
  await expect(final).toContainText("It’s decided");
  await expect(final).toContainText("9:00 AM – 10:00 AM");

  // Participants see it live, in their own zone (Berlin is 6 hours ahead of New York).
  await expect(ana.getByTestId("final-time")).toContainText("3:00 PM – 4:00 PM");
  await expect(ana.getByTestId("final-time")).toContainText("Organizer’s time");

  const [download] = await Promise.all([ana.waitForEvent("download"), ana.getByRole("link", { name: "Download .ics" }).click()]);
  expect(download.suggestedFilename()).toBe("launch-retro.ics");
  const ics = await readFile((await download.path())!, "utf8");
  expect(ics).toContain("BEGIN:VEVENT");
  expect(ics).toContain("SUMMARY:Launch retro");
  expect(ics).toMatch(/DTSTART:\d{8}T\d{6}Z/);
  expect(ics).toContain(`URL:http://localhost:3100${sharePath}`);

  await expect(ana.getByRole("link", { name: /Google Calendar/ })).toHaveAttribute("href", /calendar\.google\.com/);

  // The organizer can reopen the decision.
  await page.getByRole("button", { name: "Change time" }).click();
  await expect(page.getByTestId("final-time")).toHaveCount(0);
  await expect(ana.getByTestId("final-time")).toHaveCount(0);
  const response = await page.request.get(`/api/events/${sharePath.split("/").pop()}/ics`);
  expect(response.status()).toBe(404);
  await people.close();
});
