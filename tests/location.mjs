import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const url = process.env.URL || "http://127.0.0.1:4197/";
try {
  for (const fallback of [false, true]) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      permissions: ["geolocation"],
      geolocation: { latitude: 44.5121, longitude: 11.345, accuracy: 13 },
    });
    const page = await ctx.newPage();
    if (fallback)
      await page.addInitScript(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (t, ...args) {
          return t.startsWith("webgl") ? null : orig.call(this, t, ...args);
        };
      });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url);
    await page.locator(fallback ? ".fallback img" : "#map canvas").waitFor();
    const gps = page.getByRole("button", { name: "La mia posizione" });
    const dot = page.locator(".gps-dot:visible");
    assert.equal(await dot.count(), 0);
    await gps.tap();
    await page.locator(".place").filter({ hasText: "Bolognina" }).waitFor();
    await dot.waitFor();
    const p = await dot.boundingBox();
    assert(
      Math.abs(p.x + p.width / 2 - 195) < 2 &&
        Math.abs(p.y + p.height / 2 - 422) < 2,
    );
    await page.getByText(/precisione circa 13 m/).waitFor();
    await page.screenshot({
      path: fallback ? "/tmp/gps2d.jpg" : "/tmp/gps.jpg",
    });
    await ctx.setGeolocation({
      latitude: 44.48,
      longitude: 11.298,
      accuracy: 9,
    });
    await gps.tap();
    await page.locator(".place").filter({ hasText: "San Luca" }).waitFor();
    await ctx.setGeolocation({
      latitude: 45.46,
      longitude: 9.19,
      accuracy: 22,
    });
    await gps.tap();
    await page.getByText(/fuori dalla mappa/).waitFor();
    await page.locator(".gps-dot:visible").waitFor({ state: "hidden" });
    await ctx.grantPermissions([], { origin: new URL(url).origin });
    await gps.tap();
    await page.getByText(/Accesso negato/).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      fallback ? "2D" : "3D",
      "centratura, cambio zona, fuori area e permesso negato OK",
    );
    await ctx.close();
  }
} finally {
  await browser.close();
}
