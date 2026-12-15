import { test, expect } from "@playwright/test";
for (const width of [390, 820]) {
  test(
    "Eigene Kategorien anlegen und wiederverwenden bei " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const click = (name) =>
        page.getByRole("button", { name, exact: true }).click();
      await page.goto("/");
      await click("Rezepte");
      await click("Neue Kategorie");
      const input = page.getByLabel("Kategoriename");
      await input.fill("   ");
      await click("Kategorie erstellen");
      await expect(page.getByText(/1 bis 40 Zeichen/)).toBeVisible();
      await input.fill("  Meal   Prep  ");
      await input.press("Enter");
      const filter = page.locator('select[aria-label="Kategorie"]');
      await expect(filter).toContainText("Meal Prep");
      await page.reload();
      await click("Rezept hinzufügen");
      const dialog = page.locator("dialog");
      const select = dialog.locator("select[name=category]");
      await select.selectOption("Meal Prep");
      await dialog.locator("[name=title]").fill("Kartoffeln");
      await click("Neue Kategorie");
      await input.fill("meal prep");
      await click("Kategorie erstellen");
      await expect(dialog).toContainText("gibt es bereits");
      await input.fill("Aus dem Ofen");
      await click("Kategorie erstellen");
      await expect(select).toHaveValue("Aus dem Ofen");
      await expect(dialog.locator("[name=title]")).toHaveValue("Kartoffeln");
      await dialog.locator("[name=minutes]").fill("30");
      await dialog.locator("[name=ingredients]").fill("2 Stück Kartoffeln");
      await dialog.locator("[name=steps]").fill("Backen");
      await click("Rezept speichern");
      await expect(dialog).toContainText("Aus dem Ofen");
      await click("Schließen");
      await click("Rezepte");
      await click("Filter");
      await filter.selectOption("Aus dem Ofen");
      await expect(page.locator("article h3")).toHaveText(["Kartoffeln"]);
      await page.getByLabel("Sortierung").selectOption("asc");
      await expect(page.locator("main section h2")).toHaveText("Aus dem Ofen");
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    },
  );
}
