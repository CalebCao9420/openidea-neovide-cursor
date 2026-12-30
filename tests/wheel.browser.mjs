import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

// Optional integration test. Use an existing @playwright/test installation and its browsers.
const { chromium, webkit, expect } = createRequire(import.meta.url)("@playwright/test");
const read = name => readFileSync(new URL("../web/" + name, import.meta.url), "utf8");
const bridge = `<script>
  window.openidea = {
    onThemeChange() {},
    caret: {
      settings: { mode: "sword", swordHover: 1000 },
      render(fn) { this.paint = fn; document.body.dataset.ready = "true"; },
    },
  };
</script>`;
const effect = read("index.html")
  .replace("<head>", "<head>" + bridge)
  .replace(/<script src="([\w.\/-]+\.js)"><\/script>/g, (_, file) => "<script>" + read(file) + "</script>");

for (const engine of [webkit, chromium]) {
  test(engine.name() + " scrolls the editor beneath the sandboxed caret surface", async t => {
    const browser = await engine.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({ reducedMotion: "no-preference" });
    await page.route("**/*", route => route.abort());
    // The effect covers the viewport as a sibling of the scroller, even at rest.
    await page.setContent(`
      <style>
        main { position: relative; width: 640px; height: 360px; transform: translateZ(0); }
        #editor { width: 100%; height: 100%; overflow: auto; }
        #code { width: 1800px; height: 2400px; }
        iframe { position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%;
                 border: 0; pointer-events: none; opacity: 0; }
      </style>
      <main>
        <div id="editor"><div id="code" contenteditable="true">Text</div></div>
        <iframe inert sandbox="allow-scripts" tabindex="-1" aria-hidden="true"></iframe>
      </main>`);
    const frame = page.locator("iframe");
    await frame.evaluate((el, html) => { el.srcdoc = html; }, effect);
    await expect(frame.contentFrame().locator("body")).toHaveAttribute("data-ready", "true");
    const editor = page.locator("#editor");
    await page.mouse.click(240, 120);
    await expect(page.locator("#code")).toBeFocused();
    // Let WebKit commit the frame's hit-test regions before sending a single real wheel input.
    async function wheel(dx, dy) {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.mouse.wheel(dx, dy);
    }
    await wheel(0, 180);
    await expect.poll(() => editor.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await frame.evaluate(el => { el.style.opacity = "1"; });
    // Exercise a live animation, as well as the idle transparent frame above.
    const active = await frame.contentFrame().locator("body").evaluate(() => {
      const send = x => window.openidea.caret.paint({
        width: 640, height: 360, scrollTop: 180, scrollLeft: 0, focused: true,
        carets: [{ x, y: 160, width: 2, height: 22, primary: true }],
      });
      send(90);
      return send(426);
    });
    expect(active).toBe(true);
    await wheel(160, 0);
    await expect.poll(() => editor.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    await expect(page.locator("#code")).toBeFocused();
  });
}
