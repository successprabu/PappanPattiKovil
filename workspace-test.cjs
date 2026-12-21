// Disposable PHP server with a staged site and test credentials only.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
(async () => {
  const { admin } = JSON.parse(fs.readFileSync(process.env.ROLE_FILE));
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const native of [false, true]) {
      const p = await browser.newPage({
        viewport: { width: native ? 375 : 1366, height: 820 },
        serviceWorkers: "block",
      });
      if (native) await p.addInitScript(() => (window.androidBridge = {}));
      p.setDefaultTimeout(7000);
      await p.goto("http://127.0.0.1:4193/login/", {
        waitUntil: "networkidle",
      });
      await p.fill("[name=user]", "admin");
      await p.fill("[name=password]", admin);
      await p.click(".access .primary");
      if (native) await p.click('[data-tool="entries"]');
      else {
        await p.click('[data-tool="fields"]');
        const title = p
          .frameLocator("iframe[data-editor]")
          .locator("#homeTitle0");
        await title.fill("கோயில்");
        const toggle = p.locator(".compactToggle");
        await toggle.click();
        await p.waitForTimeout(300);
        assert.equal(await toggle.getAttribute("aria-expanded"), "false");
        assert((await p.locator(".toolRail").boundingBox()).width < 80);
        for (const button of await p.locator(".toolRail button").all()) {
          assert(await button.getAttribute("title"));
          assert(await button.locator("svg").isVisible());
          assert(!(await button.locator("span").isVisible()));
        }
        if (process.env.SHOTS)
          await p.screenshot({ path: process.env.SHOTS + "/compact.png" });
        await toggle.press("Enter");
        assert.equal(await title.inputValue(), "கோயில்");
        await p.waitForTimeout(300);
        if (process.env.SHOTS)
          await p.screenshot({ path: process.env.SHOTS + "/expanded.png" });
        await toggle.click();
        await p.click('[data-tool="folder"]');
        await p
          .frameLocator('iframe[title="Website editor"]')
          .locator("#gallery")
          .waitFor();
        const rail = await p.locator(".toolRail").boundingBox(),
          body = await p.locator(".workspaceContent").boundingBox();
        assert(rail.x + rail.width <= body.x);
        if (process.env.SHOTS)
          await p.screenshot({ path: process.env.SHOTS + "/sidebar.png" });
        await p.setViewportSize({ width: 390, height: 840 });
      }
      await p.click(".railToggle");
      await p.locator(".railDrawer[open]").waitFor();
      await p.waitForTimeout(300);
      if (process.env.SHOTS)
        await p.screenshot({
          path: process.env.SHOTS + "/drawer-" + native + ".png",
        });
      await p.locator('.railDrawer [data-tool="entry"]').click();
      await p
        .frameLocator('iframe[title="Ledger"]')
        .locator("#entry")
        .waitFor();
      assert.equal(await p.locator("dialog[open]").count(), 0);
      await p.click(".railToggle");
      await p.keyboard.press("Escape");
      assert.equal(await p.locator("dialog[open]").count(), 0);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.close();
      console.log(
        native ? "App navigation passed" : "Desktop and mobile web passed",
      );
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 350));
  process.exitCode = 1;
});
