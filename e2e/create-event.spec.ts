import { expect, test } from "@playwright/test";
import { createEvent } from "./helpers/flows";

test("organizer creates an event and gets a share link and a private admin link", async ({ page }) => {
  const { adminPath, sharePath } = await createEvent(page, { title: "Roadmap review" });

  await expect(page.getByRole("heading", { name: "Roadmap review" })).toBeVisible();
  await expect(page.getByText("Your event is ready")).toBeVisible();
  await expect(page.getByText("Organizer view")).toBeVisible();
  expect(sharePath).toMatch(/^\/e\/[a-z0-9]{10}$/);
  await expect(page.getByLabel("Your private admin link")).toHaveValue(new RegExp(`${adminPath}$`));
  await expect(page.getByText("Waiting for responses")).toBeVisible();

  // The home page remembers the admin link on this device.
  await page.goto("/");
  await page.getByRole("link", { name: /Roadmap review/ }).click();
  await expect(page).toHaveURL(new RegExp(`${adminPath}$`));
});

test("the form shows server-side validation errors next to the fields", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText("Give your event a title")).toBeVisible();
  await expect(page.getByLabel("What are you scheduling?")).toHaveAttribute("aria-invalid", "true");

  await page.getByLabel("What are you scheduling?").fill("Too short");
  await page.getByLabel("Earliest").selectOption({ label: "5:00 PM" });
  await page.getByLabel("Latest").selectOption({ label: "9:00 AM" });
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText("The day must end after it starts")).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("unknown share and admin links show a friendly 404", async ({ page }) => {
  await page.goto("/e/doesnotexist");
  await expect(page.getByRole("heading", { name: "We couldn’t find that event" })).toBeVisible();
  await page.goto(`/manage/${"x".repeat(43)}`);
  await expect(page.getByRole("heading", { name: "We couldn’t find that event" })).toBeVisible();
});
