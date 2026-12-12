import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const errors = [];
async function check(mobile) {
  const page = await browser.newPage({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  page.setDefaultTimeout(45000);
  await page.goto(process.env.URL || "http://localhost:5173/");
  await page.locator(".hours").waitFor();
  await page.locator("#map canvas").waitFor();
  await page.waitForTimeout(5000);
  await page.screenshot({
    path: mobile ? "/tmp/mobile.jpg" : "/tmp/test.jpg",
    quality: 94,
  });
  console.log("screen", mobile);
  if (mobile) await page.locator(".collapse").click();
  await page.locator(".foot").click();
  await page.getByText("Centraline ARPAE").waitFor();
  await page.getByLabel("Chiudi", { exact: true }).click();
  if (mobile) await page.locator(".collapse").click();
  await page.locator(".hours button.chosen + button").click();
  assert((await page.locator(".source").innerText()).includes("Fusion"));
  await page.locator(".now").click();
  if (!mobile) {
    await page
      .locator(".hours button.chosen")
      .evaluate((b) =>
        b.parentElement.children[
          Array.from(b.parentElement.children).indexOf(b) + 6
        ].click(),
      );
    await page.waitForTimeout(1500);
    await page.screenshot({ path: "/tmp/day.jpg" });
    await page.locator(".now").click();
  }
  await page.locator(".place").click();
  await page.getByText("San Luca", { exact: true }).last().click();
  await page.locator(".place").filter({ hasText: "San Luca" }).waitFor();
  await page.locator(".level").click();
  await page
    .locator("article .option")
    .filter({ hasText: "Radar ARPAE" })
    .click();
  await page.locator(".radar canvas").waitFor();
  await page.getByLabel("Chiudi", { exact: true }).click();
  await page.locator(".level").click();
  await page
    .locator("article .option")
    .filter({ hasText: "Temperatura" })
    .first()
    .click();
  await page.locator(".legend").waitFor();
  await page.locator(".spot:visible").first().waitFor();
  if (!mobile) await page.screenshot({ path: "/tmp/grid.jpg" });
  await page.getByLabel("Nascondi interfaccia").click();
  await page.getByLabel("Mostra interfaccia").click();
  if (
    !mobile &&
    (await page.evaluate(() => !!navigator.serviceWorker.controller))
  ) {
    await page.context().setOffline(true);
    await page.reload();
    await page.locator(".hours").waitFor();
    await page.locator("#map canvas").waitFor();
    await page.context().setOffline(false);
    console.log("offline ok");
  }
  await page.close();
}
try {
  await check(true);
  await check(false);
  const fallback = await browser.newPage();
  await fallback.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith("webgl") ? null : orig.call(this, type, ...args);
    };
  });
  await fallback.goto(process.env.URL || "http://localhost:5173/");
  await fallback.locator(".fallback img").waitFor();
  await fallback.close();
  console.log("2D ok");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
