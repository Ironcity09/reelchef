import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 390, height: 844 } });
test("Aktionstaste führt direkt zur Vorschau und speichert erst nach Bestätigung", async ({
  page,
}) => {
  const caption =
    "13:20\nKommentare\n@profil\nKürbis & Möhren\n2 Portionen\n35 Minuten\nZutaten\n300 g Kürbis\n1 Stück Möhre\nZubereitung\nGemüse kochen.\nAntworten";
  const requests = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("/#rezept=" + encodeURIComponent(caption));
  await expect(page.getByText("Rezeptvorschau")).toBeVisible();
  await expect(page.locator("[name=title]")).toHaveValue("Kürbis & Möhren");
  await expect(page.locator("[name=ingredients]")).toHaveValue(
    "300 g Kürbis\n1 Stück Möhre",
  );
  await expect(page.locator("[name=steps]")).toHaveValue("Gemüse kochen.");
  expect(new URL(page.url()).hash).toBe("");
  expect(requests.some((url) => url.includes("M%C3%B6hren"))).toBe(false);
  expect(
    await page.evaluate(() => localStorage.getItem("reelchef-v1")),
  ).toBeNull();
  await page.getByText("Rezept speichern").click();
  await expect(page.locator("dialog .detail")).toContainText("Kürbis & Möhren");
});
test("Unvollständige Übergabe und zweiter Aufruf im selben Tab", async ({
  page,
}) => {
  await page.goto("/#rezept=Nur%20Text");
  await expect(page.getByLabel("Rezepttext")).toHaveValue("Nur Text");
  await page.getByRole("button", { name: "Schließen" }).click();
  await page.evaluate(() => {
    location.hash =
      "rezept=" + encodeURIComponent("Toast\n2 Scheiben Brot\nBrot rösten.");
  });
  await expect(page.locator("[name=title]")).toHaveValue("Toast");
  await page.getByRole("button", { name: "Schließen" }).click();
  await expect(page.getByLabel("Rezepttext")).toHaveValue(/Brot rösten/);
});
