import { createRequire } from "node:module";
import test from "node:test";

const { chromium, webkit, expect } = createRequire(import.meta.url)("@playwright/test");
const preview = new URL("../preview.html", import.meta.url);

for (const engine of [webkit, chromium]) {
  test(engine.name() + " renders each preview mode, restores the caret and isolates its settings", async (t) => {
    const browser = await engine.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({ reducedMotion: "no-preference" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.context().setOffline(true);
    await page.route("**/*", (route) => {
      if (route.request().url().startsWith(new URL(".", preview).href)) { return route.continue(); }
      errors.push(route.request().url());
      return route.abort();
    });
    // Drive the real animation loop at fixed times, even on slow CI workers.
    await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
    await page.clock.pauseAt(new Date("2026-01-01T00:00:10Z"));
    await page.goto(preview.href);
    const mode = page.locator("#mode");
    const stage = page.locator("#stage");
    const caret = page.locator("#native");
    const painted = () =>
      page.locator("canvas").evaluate((canvas) => {
        const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
        return new Uint32Array(pixels.data.buffer).filter((pixel) => pixel !== 0).length;
      });
    await expect(mode).toHaveValue("classic");
    const choices = await mode.locator("option").evaluateAll((options) => options.map((o) => o.value));
    expect(choices).toHaveLength(11);
    for (const value of choices) {
      await mode.selectOption(value);
      // A mode change starts a demo jump. Stop its replay and let it settle first.
      await stage.press("ArrowLeft");
      await page.clock.fastForward(1600);
      await stage.press("Shift+ArrowDown");
      await page.clock.runFor(64);
      await expect(caret, value).toBeHidden();
      // More than a standalone 2px caret must be visible.
      expect(await painted(), value).toBeGreaterThan(100);
      await page.clock.fastForward(1600);
      await expect(caret, value).toBeVisible();
      expect(await painted(), value).toBe(0);
    }
    await page.locator("#swordLaunch").selectOption("burst");
    await mode.selectOption("flow");
    const softness = page.locator("#flowSoftness");
    await expect(softness).toBeHidden();
    await page.locator("#flowStyle").selectOption("mist");
    await expect(softness).toBeVisible();
    await softness.press("ArrowLeft");
    await mode.selectOption("sword");
    await expect(page.locator("#swordLaunch")).toHaveValue("burst");
    await page.locator("#reset").click();
    await expect(page.locator("#swordLaunch")).toHaveValue("draw");
    await mode.selectOption("flow");
    await expect(page.locator("#flowStyle")).toHaveValue("mist");
    await expect(softness).toHaveValue("69");
    await page.locator("#reset").click();
    await expect(softness).toBeHidden();
    expect(errors).toEqual([]);
  });
}
