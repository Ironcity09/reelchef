import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  permissions: ["clipboard-read", "clipboard-write"],
});
const click = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
test("Screenshot lokal erkennen, zuschneiden und speichern", async ({
  page,
}) => {
  test.setTimeout(60000);
  const calls = [];
  page.on("request", (r) => {
    if (
      r.method() === "POST" ||
      new URL(r.url()).origin !== "http://localhost:3111"
    )
      calls.push(r.url());
  });
  await page.goto("/");
  await click(page, "Rezept importieren");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 850;
    c.height = 550;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "black";
    ctx.font = "36px Arial";
    [
      "Kartoffelsuppe",
      "2 Portionen",
      "20 Minuten",
      "Zutaten",
      "300 g Kartoffeln",
      "500 ml Wasser",
      "Zubereitung",
      "Kartoffeln kochen.",
    ].forEach((line, i) => ctx.fillText(line, 40, 55 + 60 * i));
    return c.toDataURL().split(",")[1];
  });
  await page.getByLabel("Screenshot", { exact: true }).setInputFiles({
    name: "rezept.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await expect(page.getByLabel("Rezepttext")).toHaveValue(/Kartoffeln/, {
    timeout: 35000,
  });
  await page.getByLabel("Als Rezeptbild übernehmen").check();
  await expect(page.locator(".crop-box img")).toBeVisible();
  await page.getByLabel("Zoom").press("ArrowRight");
  await click(page, "Rezept prüfen");
  await expect(page.getByText("Rezeptvorschau")).toBeVisible();
  await expect(page.locator("[name=ingredients]")).toHaveValue(
    /300 g Kartoffeln/,
  );
  await expect(page.locator("[name=category]")).toHaveValue("Suppe");
  await expect(page.getByAltText("Rezeptbild-Vorschau")).toBeVisible();
  await click(page, "Rezept speichern");
  await expect(page.locator("dialog .detail")).toContainText("Kartoffelsuppe");
  expect(calls).toEqual([]);
});
test("Kurzbefehle öffnen nur die Vorschau, Link bestätigen", async ({
  page,
}) => {
  await page.goto(
    "/#import=" +
      encodeURIComponent("https://instagram.com/reel/OnlyLink/?igsh=abc"),
  );
  await expect(page.getByLabel("Link zum Beitrag")).toHaveValue(
    "https://www.instagram.com/reel/OnlyLink/",
  );
  await expect(page.getByText("Rezept prüfen", { exact: true })).toBeDisabled();
  await click(page, "Für später vormerken");
  await expect(page.locator(".queue")).toContainText("OnlyLink");
});
test("Text und ChatGPT-Antwort ohne Link", async ({ page }) => {
  await page.goto("/");
  await click(page, "Rezept importieren");
  await page.evaluate(() =>
    navigator.clipboard.writeText("Toast\n2 Scheiben Brot\nBrot rösten."),
  );
  await click(page, "Zwischenablage");
  await page.getByText("Mit ChatGPT ergänzen").click();
  await click(page, "Auftrag kopieren");
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("2 Scheiben Brot");
  const answer = {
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
    ingredients: [{ name: "Toast", amount: 2, unit: "Scheiben" }],
    steps: ["Rösten"],
  };
  await page.evaluate(
    (value) => navigator.clipboard.writeText(value),
    "Hier ist dein Rezept.\n" + JSON.stringify(answer) + "\nGuten Appetit!",
  );
  await click(page, "Antwort aus Zwischenablage übernehmen");
  await expect(page.locator("[name=title]")).toHaveValue("Toast");
  await click(page, "Schließen");
  await expect(page.getByLabel("Rezepttext")).toHaveValue(/Scheiben Brot/);
});
test("MP4-Standbild lokal lesen", async ({ page }) => {
  await page.goto("/");
  await click(page, "Rezept importieren");
  await page
    .getByLabel("Video", { exact: true })
    .setInputFiles("tests/fixtures/recipe.mp4");
  await page.locator("video").evaluate(async (v) => {
    v.muted = true;
    await v.play();
  });
  await click(page, "Standbild auslesen");
  await expect(page.getByLabel("Rezepttext")).toHaveValue(/Kartoffeln/, {
    timeout: 20000,
  });
});
test("Video und Screenshot direkt zur Vorschau, ohne externen Dienst", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (r) => {
    if (
      r.method() === "POST" ||
      new URL(r.url()).origin !== "http://localhost:3111"
    )
      requests.push(r.url());
  });
  await page.goto("/");
  await click(page, "Rezept importieren");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 820;
    c.height = 380;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 820, 380);
    ctx.fillStyle = "black";
    ctx.font = "38px Arial";
    [
      "Kartoffelsuppe",
      "2 Portionen",
      "20 Minuten",
      "500 ml Wasser",
      "Kartoffeln kochen.",
    ].forEach((line, i) => ctx.fillText(line, 40, 60 + i * 60));
    return c.toDataURL().split(",")[1];
  });
  const { readFile } = await import("node:fs/promises");
  await page.getByLabel("Video & Screenshots erkennen").setInputFiles([
    {
      name: "reel.mp4",
      mimeType: "video/mp4",
      buffer: await readFile("tests/fixtures/recipe.mp4"),
    },
    {
      name: "caption.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    },
  ]);
  await expect(page.getByText("Rezeptvorschau")).toBeVisible({
    timeout: 20000,
  });
  await expect(page.locator("[name=title]")).toHaveValue("Kartoffelsuppe");
  await expect(page.locator("[name=ingredients]")).toHaveValue(
    "500 ml Wasser\n300 g Kartoffeln",
  );
  await expect(page.locator("[name=serves]")).toHaveValue("2");
  await expect(page.getByAltText("Rezeptbild-Vorschau")).toBeVisible();
  expect(requests).toEqual([]);
});
