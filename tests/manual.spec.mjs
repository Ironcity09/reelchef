import { test, expect } from "@playwright/test";
test("Manuelle Analyse auf dem Smartphone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Importe", exact: true }).click();
  const url = "https://instagram.com/reel/ToastTest/";
  await page.getByLabel("Instagram-Link").fill(url);
  await page.getByRole("button", { name: "Link speichern" }).click();
  const job = page.locator(".queue .panel").filter({ hasText: "ToastTest" });
  await job.getByText("Mit KI analysieren").click();
  const caption = job.getByLabel(/Beschreibung/);
  await caption.fill(url);
  await expect(job.getByText("Analyseauftrag kopieren")).toBeDisabled();
  await caption.fill("2 Scheiben Toast rösten");
  await expect(job.getByText("Analyseauftrag kopieren")).toBeEnabled();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  const field = job.getByLabel(/JSON-Ergebnis/);
  await field.fill("{}");
  await job.getByText("JSON prüfen und übernehmen").click();
  await expect(job.getByRole("alert")).toContainText("Ungültiges Rezept");
  await field.fill(
    JSON.stringify({
      title: "Toast",
      description: "Knusprig",
      category: "Snack",
      diet: "Vegetarisch",
      serves: 1,
      prep: 2,
      cook: 3,
      kcal: 200,
      protein: 3,
      carbs: 20,
      fat: 2,
      notes: "Schätzung",
      ingredients: [{ name: "Toast", amount: null, unit: "Scheiben" }],
      steps: ["Rösten"],
    }),
  );
  await job.getByText("JSON prüfen und übernehmen").click();
  const dialog = page.locator("dialog");
  await expect(dialog).toContainText("Rezeptvorschau");
  await expect(dialog.locator("[name=ingredients]")).toHaveValue(
    "? Scheiben Toast",
  );
  await dialog.locator("[name=ingredients]").fill("2 Scheiben Toast");
  await dialog.locator("[name=title]").fill("Korrigierter Toast");
  await dialog.getByText("Rezept speichern").click();
  await expect(dialog).toContainText("Korrigierter Toast");
  await expect(dialog).toContainText("Geschätzt");
});
