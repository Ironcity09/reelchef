import { test, expect } from "@playwright/test";
test("Privates Konto mit simuliertem Supabase-Server", async ({ page }) => {
  const user = { id: crypto.randomUUID(), email: "probe@example.org" };
  let data = {
    recipes: [],
    inbox: [],
    shopping: {},
    favorites: [],
    checked: [],
    plan: {},
    version: 0,
  };
  let stored = false;
  await page.route("https://reelchef-test.supabase.co/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    if (path.includes("reelchef-temp")) return route.fulfill({ json: [] });
    if (path === "/auth/v1/token")
      return route.fulfill({
        json: {
          user,
          access_token: "test-session",
          refresh_token: "test-refresh",
          expires_in: 3600,
          token_type: "bearer",
        },
      });
    if (path === "/auth/v1/user") return route.fulfill({ json: user });
    if (path === "/auth/v1/logout") return route.fulfill({ status: 204 });
    if (path.endsWith("/load_kitchen")) return route.fulfill({ json: data });
    if (path.endsWith("/save_kitchen")) {
      data = req.postDataJSON().payload;
      expect(data.owner).toBe(user.id);
      return route.fulfill({ json: ++data.version });
    }
    if (path.includes("/recipe-images/" + user.id + "/")) {
      if (req.method() === "POST") {
        stored = true;
        return route.fulfill({ json: { Key: path } });
      }
      return route.fulfill({
        contentType: "image/jpeg",
        body: Buffer.from(stored ? "image" : ""),
      });
    }
    await route.abort();
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await expect(page.locator(".hero")).toBeVisible();
  await click("Konto");
  await page.getByLabel("E-Mail").fill(user.email);
  await page.getByLabel("Passwort").fill("lokaler Test");
  await click("Privat anmelden");
  await expect(page.getByText("Deine Küche ist bereit")).toBeVisible();
  await click("Rezept hinzufügen");
  await click("Neue Kategorie");
  await page.getByLabel("Kategoriename").fill("Familienküche");
  await click("Kategorie erstellen");
  for (const [key, value] of Object.entries({
    title: "Testgericht",
    minutes: "20",
    ingredients: "1 Stück Ei",
    steps: "Kochen",
  }))
    await page.locator('[name="' + key + '"]').fill(value);
  await page.locator("input[type=file]").setInputFiles("public/192.png");
  await click("Rezept speichern");
  await expect(page.locator("dialog")).toContainText("Testgericht");
  expect(data.recipes[0].category).toBe("Familienküche");
  expect(stored).toBe(true);
  expect(data.recipes[0].image.startsWith(user.id + "/")).toBe(true);
  await click("Schließen");
  data = {
    ...data,
    version: data.version + 1,
    recipes: data.recipes.map((r) => ({ ...r, category: "Vom Tablet" })),
    inbox: [
      "https://www.instagram.com/reel/AnderesGeraet/",
      "https://www.instagram.com/reel/Zwei/",
    ],
  };
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await page.getByRole("button", { name: /^Importe\b/ }).click();
  await expect(page.getByText("AnderesGeraet", { exact: true })).toBeVisible();
  await click("Rezepte");
  await click("Filter");
  await page
    .locator('select[aria-label="Kategorie"]')
    .selectOption("Vom Tablet");
  await expect(page.locator("article")).toContainText("Testgericht");
  await page.getByRole("button", { name: /^Importe\b/ }).click();
  let attempts = 0;
  await page.route("**/api/analyze", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: { cap: 5 } });
    attempts++;
    return route.fulfill({
      status: 429,
      json: { message: "Tageslimit erreicht." },
    });
  });
  await page.getByLabel("KI-Anbieter").selectOption("api");
  for (const name of ["AnderesGeraet", "Zwei"]) {
    const job = page.locator(".queue .panel").filter({ hasText: name });
    await job.locator("summary").first().click();
    await job.getByLabel(/Beschreibung/).fill("2 Eier kochen");
    await job.getByLabel(/Auswählen/).check();
  }
  const batch = page.getByRole("button", { name: "Auswahl analysieren (2)" });
  await expect(batch).toBeDisabled();
  await page.getByLabel(/Ich bin volljährig/).check();
  await batch.click();
  await expect(page.getByText(/Verarbeitung gestoppt/)).toBeVisible();
  expect(attempts).toBe(1);
  await click("Konto");
  await click("Abmelden");
  await expect(page.locator(".hero")).toContainText("Garnelen");
  await expect(page.locator("main")).not.toContainText("Testgericht");
});

test("Diagnose ohne Login und sichere Anmeldefehler", async ({ page }) => {
  let attempts = 0;
  await page.route("https://reelchef-test.supabase.co/**", async (route) => {
    const req = route.request();
    expect(req.headers().apikey).toBe("sb_publishable_test");
    if (new URL(req.url()).pathname === "/auth/v1/settings") {
      expect(req.method()).toBe("GET");
      expect(req.headers().authorization).toBeUndefined();
      expect(req.postData()).toBeNull();
      return route.fulfill({ json: { external: { email: true } } });
    }
    expect(req.url()).toContain("/auth/v1/token?grant_type=password");
    expect(req.postDataJSON().password).toBe(" test ");
    attempts++;
    if (attempts === 1)
      return route.fulfill({
        status: 401,
        json: { message: "Invalid API key" },
      });
    if (attempts === 2)
      return route.fulfill({
        status: 400,
        headers: {
          "Access-Control-Expose-Headers": "X-Supabase-Api-Version",
          "X-Supabase-Api-Version": "2024-01-01",
        },
        json: { code: "invalid_credentials", message: "private details" },
      });
    return route.abort();
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await expect(page.locator(".hero")).toBeVisible();
  await click("Konto");
  await click("Verbindung prüfen");
  await expect(page.getByText(/API-Key akzeptiert/)).toBeVisible();
  expect(attempts).toBe(0);
  await page.getByLabel("E-Mail").fill("probe@example.org");
  await page.getByLabel("Passwort").fill(" test ");
  for (const code of [
    /invalid_api_key/,
    /invalid_credentials/,
    /network_error/,
  ]) {
    await click("Privat anmelden");
    await expect(page.getByText(code)).toBeVisible();
    await expect(page.getByText("private details")).toHaveCount(0);
  }
});
