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
  expect(stored).toBe(true);
  expect(data.recipes[0].image.startsWith(user.id + "/")).toBe(true);
  await click("Schließen");
  await click("Konto");
  await click("Abmelden");
  await expect(page.locator(".hero")).toContainText("Garnelen");
  await expect(page.locator("main")).not.toContainText("Testgericht");
});
