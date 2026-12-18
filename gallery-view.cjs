const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const photos = [
      "temple",
      "chapters/2",
      "chapters/3",
      "chapters/4",
      "chapters/1",
      "chapters/5",
      "chapters/0",
    ];
    const ids = photos.map((_, i) => String(i).padStart(64, "0"));
    for (const width of [1440, 390, 360]) {
      const native = width === 360;
      const p = await browser.newPage({
        viewport: { width, height: width > 400 ? 900 : 800 },
        hasTouch: true,
        reducedMotion: native ? "reduce" : "no-preference",
        serviceWorkers: "block",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(9000);
      if (native) await p.addInitScript(() => (window.androidBridge = {}));
      await p.route("**/publish.php*", (r) =>
        r.fulfill({
          json: {
            revision: "test",
            content: {
              gallery: ids.map((id) => "/published/" + id + ".webp"),
              galleryTa: ids.map((_, i) => (i % 2 ? "திருவிழா" : "திருக்கோயில்")),
              galleryEn: ids.map((_, i) =>
                i % 2 ? "Festivals" : "Temple views",
              ),
            },
          },
        }),
      );
      await p.route("**/published/*", (r) => {
        const id = r.request().url().split("/").pop().split(".")[0];
        return r.fulfill({
          path: "public/" + photos[ids.indexOf(id)] + ".webp",
        });
      });
      await p.goto("http://127.0.0.1:4173/gallery/", {
        waitUntil: "networkidle",
      });
      await p.locator(".incoming.ready").waitFor();
      await p.locator(".photoStage").evaluate(async (el) => {
        await Promise.all(
          el.getAnimations({ subtree: true }).map((a) => a.finished),
        );
      });
      if (width < 760) {
        const image = await p.locator(".largePhoto").boundingBox();
        const arrow = await p.locator(".photoNext").boundingBox();
        assert(
          arrow.y >= image.y + image.height,
          "Mobile controls should be below the photo",
        );
      }
      if (process.env.SHOTS)
        await p.screenshot({ path: process.env.SHOTS + width + ".png" });
      const pager = () => p.innerText(".pager");
      assert.equal(await pager(), "1 / 7");
      await p.click(".photoNext");
      await p.waitForSelector(".incoming.ready");
      assert.equal(await pager(), "2 / 7");
      assert.equal(
        await p
          .locator(".incoming")
          .evaluate((el) => getComputedStyle(el).animationName),
        native ? "none" : "photoFade",
      );
      await p.keyboard.press("ArrowLeft");
      assert.equal(await pager(), "1 / 7");
      await p.click(".photoTools button:last-child");
      await p.waitForSelector("dialog[open]");
      await p.keyboard.press("ArrowLeft");
      assert.equal(await pager(), "7 / 7");
      await p.keyboard.press("Escape");
      await p.waitForSelector("dialog", { state: "detached" });
      await p.locator(".thumbs button").nth(2).click();
      assert.equal(await pager(), "3 / 7");
      const stage = p.locator(".photoStage");
      await stage.dispatchEvent("touchstart", {
        touches: [{ identifier: 1, clientX: 280, clientY: 240 }],
      });
      await stage.dispatchEvent("touchend", {
        changedTouches: [{ identifier: 1, clientX: 60, clientY: 250 }],
      });
      assert.equal(await pager(), "4 / 7");
      if (width === 1440) {
        await p.click(".photoTools button:first-child");
        await p.waitForFunction(
          () => document.querySelector(".pager")?.textContent === "5 / 7",
        );
        await p.click(".photoTools button:first-child");
      }
      await p.selectOption(".titleFilter select", { index: 1 });
      assert.equal(await pager(), "1 / 4");
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      assert.deepEqual(errors, []);
      console.log(width, "gallery checks passed");
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
