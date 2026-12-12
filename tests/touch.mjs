import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36",
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  await page.goto(process.env.URL || "http://127.0.0.1:4189/");
  await page.locator(".install").waitFor();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: "/tmp/android.jpg" });
  await page.getByText("Più tardi").tap();
  await page.getByRole("button", { name: "2D", exact: true }).tap();
  const marker = page.locator(".pin").filter({ hasText: "Due Torri" });
  await marker.waitFor();
  const box = () => marker.boundingBox();
  const before = await box();
  const cd = await page.context().newCDPSession(page);
  const touch = (type, ...pts) =>
    cd.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: pts.map(([x, y], id) => ({ x, y, id })),
    });
  await touch("touchStart", [140, 455]);
  await touch("touchMove", [190, 505]);
  await page.waitForTimeout(650);
  const after = await box();
  await touch("touchEnd");
  console.log(
    "Spostamento per 50 × 50 px",
    after?.x - before.x,
    after?.y - before.y,
  );
  assert(
    after.x - before.x > 40 &&
      after.x - before.x < 67 &&
      after.y - before.y > 40 &&
      after.y - before.y < 67,
  );
  await touch("touchStart", [100, 465], [290, 465]);
  await touch("touchMove", [55, 465], [335, 465]);
  await touch("touchEnd");
  await page.waitForTimeout(650);
  const enlarged = await box();
  assert(enlarged.x > after.x + 10);
  assert.equal(await page.locator("article").count(), 0);
  const rotation = () =>
    page
      .locator(".compass svg")
      .evaluate((el) => getComputedStyle(el).transform);
  const old = await rotation();
  await touch("touchStart", [100, 465], [290, 465]);
  await touch("touchMove", [100, 425], [290, 505]);
  await touch("touchEnd");
  await page.waitForTimeout(700);
  assert.notEqual(await rotation(), old);
  await page.getByLabel("Impostazioni").tap();
  await page.getByText("Installa BOLOMETEO", { exact: true }).waitFor();
  // Emula soltanto l'evento browser, senza installare nulla sul dispositivo.
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(e, {
      prompt: async () => {
        document.body.dataset.prompted = "yes";
      },
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    window.dispatchEvent(e);
  });
  await page.getByText("Installa BOLOMETEO", { exact: true }).tap();
  await page.waitForFunction(() => document.body.dataset.prompted === "yes");
  assert.deepEqual(errors, []);
  console.log("Zoom, rotazione, invito e gestione evento Android OK");
} finally {
  await browser.close();
}
