import { expect, test } from "@playwright/test";
import { createEvent, join } from "./helpers/flows";

test("organizer edits details, removes a participant and deletes the event", async ({ page, browser }) => {
  const { sharePath, adminPath } = await createEvent(page, { title: "Offsite" });

  const guestContext = await browser.newContext({ timezoneId: "America/New_York", locale: "en-US" });
  const guest = await guestContext.newPage();
  await join(guest, sharePath, "Spammy McSpam");

  await page.goto(adminPath);
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Title").fill("Offsite 2027");
  await page.getByLabel("Description").fill("Lisbon, probably.");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByRole("heading", { name: "Offsite 2027" })).toBeVisible();
  await expect(guest.getByRole("heading", { name: "Offsite 2027" })).toBeVisible();
  await expect(guest.getByText("Lisbon, probably.")).toBeVisible();

  await page.getByRole("button", { name: "Remove Spammy McSpam" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("Waiting for responses")).toBeVisible();
  await expect(guest.getByText("Your response was removed by the organizer")).toBeVisible();

  await page.getByRole("button", { name: "Delete event" }).click();
  await page.getByRole("button", { name: "Yes, delete forever" }).click();
  await expect(page.getByRole("heading", { name: "This event was deleted" })).toBeVisible();
  await expect(guest.getByRole("heading", { name: "This event was deleted" })).toBeVisible();

  await page.goto(adminPath);
  await expect(page.getByRole("heading", { name: "We couldn’t find that event" })).toBeVisible();
  await guestContext.close();
});
