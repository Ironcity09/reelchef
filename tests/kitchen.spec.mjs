import { test, expect } from "@playwright/test";
for (const width of [390, 820, 1440])
  test("Rezept, Planung und Import bei " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const field = (name) => page.locator('[name="' + name + '"]');
    await page.goto("/");
    await expect(page.locator(".hero")).toBeVisible();
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await click("Favoriten");
    await expect(page.locator("article")).toHaveCount(3);
    await page.locator("article .heart").first().click();
    await expect(page.locator("article")).toHaveCount(2);
    await click("Übersicht");
    await click("Rezept ansehen");
    await click("Mehr");
    await expect(page.locator("dialog")).toContainText("300 g Linguine");
    await page.locator("dialog input").first().check();
    await click("Auf die Einkaufsliste");
    await click("Schließen");
    await click("Einkaufsliste");
    await expect(page.locator("main")).toContainText("300 g Linguine");
    await click("Wochenplan");
    await page.locator("select").first().selectOption({ index: 1 });
    await page.reload();
    await click("Wochenplan");
    await expect(page.locator("select").first()).not.toHaveValue("");
    page.once("dialog", (d) => d.accept());
    await click("Einkaufsliste erstellen");
    await click("Einkaufsliste");
    await expect(page.locator("main")).toContainText("100 g Quinoa");
    await click("Rezepte");
    await expect(page.locator("article")).toHaveCount(12);
    const order = page.getByLabel("Sortierung");
    const titles = page.locator("article h3");
    const original = await titles.allTextContents();
    await order.selectOption("asc");
    const headings = page.locator("main section h2");
    const names = await headings.allTextContents();
    expect(names.length).toBeGreaterThan(1);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "de")));
    for (const group of await page.locator("main section:has(article)").all()) {
      const items = await group.locator("article h3").allTextContents();
      expect(items).toEqual(
        [...items].sort((a, b) => a.localeCompare(b, "de")),
      );
    }
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await order.selectOption("desc");
    await expect(headings).toHaveText([...names].reverse());
    await order.selectOption("default");
    await expect(titles).toHaveText(original);
    await order.selectOption("asc");
    await click("Favoriten");
    await expect(order).toHaveValue("asc");
    await expect(page.locator("article")).toHaveCount(2);
    await click("Rezepte");
    await page.getByRole("searchbox").fill("Quinoa");
    await expect(page.locator("article")).toHaveCount(1);
    await click("Filter");
    await page.getByLabel("Dauer").selectOption("15");
    await expect(page.locator("article")).toHaveCount(0);
    await click("Importe");
    const file = page.locator("input[type=file]");
    await file.first().setInputFiles({
      name: "saved.json",
      mimeType: "application/json",
      buffer: Buffer.from('["https://www.instagram.com/reel/XYZ/"]'),
    });
    await click("Rezept ergänzen");
    await field("title").fill("Mein Toast");
    await field("minutes").fill("3");
    await field("ingredients").fill("2 Scheiben Toast");
    await field("steps").fill("Toast rösten.");
    await field("file").setInputFiles("public/192.png");
    await click("Rezept speichern");
    await expect(page.locator("dialog")).toContainText("Instagram-Original");
    await click("Bearbeiten");
    await field("title").fill("Mein Frühstück");
    await click("Rezept speichern");
    await expect(page.locator("dialog")).toContainText("Mein Frühstück");
    await click("Schließen");
    await click("Importe");
    await file.last().setInputFiles({
      name: "kaputt.json",
      mimeType: "application/json",
      buffer: Buffer.from("[{}]"),
    });
    await expect(page.getByRole("status")).toContainText(
      "Ungültige JSON-Datei",
    );
    const download = page.waitForEvent("download");
    await click("Rezepte exportieren");
    const path = await (await download).path();
    await file.last().setInputFiles(path);
    await expect(page.getByRole("status")).toContainText(
      "13 Rezepte importiert",
    );
    await click("Rezepte");
    await expect(page.locator("article")).toHaveCount(26);
    await page.locator(".card").first().click();
    page.once("dialog", (d) => d.accept());
    await click("Löschen");
    await expect(page.locator("article")).toHaveCount(25);
    await click("Farbschema wechseln");
    await expect(page.locator(".shell")).toHaveClass(/dark/);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  });
