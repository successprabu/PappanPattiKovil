// Local disposable test installation only.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const native of [false, true]) {
      const p = await b.newPage({
        serviceWorkers: "block",
        viewport: { width: native ? 375 : 1440, height: 860 },
      });
      p.setDefaultTimeout(6000);
      if (native) await p.addInitScript(() => (window.androidBridge = {}));
      await p.goto("http://127.0.0.1:4193/login/", {
        waitUntil: "networkidle",
      });
      const shot = async (name) => {
        if (process.env.SHOTS)
          await p.screenshot({
            path: process.env.SHOTS + "/" + name + native + ".png",
          });
      };
      await p.waitForSelector("html[data-theme]");
      assert.equal(await p.getAttribute("html", "data-theme"), "light");
      await p.click(".themeToggle");
      await p.reload({ waitUntil: "networkidle" });
      await p.waitForSelector("html[data-theme]");
      assert.equal(await p.getAttribute("html", "data-theme"), "dark");
      if (!native) await p.click(".language");
      await p.fill("[name=user]", "admin");
      await p.fill(
        "[name=password]",
        JSON.parse(require("fs").readFileSync(process.env.ROLE_FILE)).admin,
      );
      await p.click(".access .primary");
      const tool = async (id) => {
        if (await p.locator(".railToggle").isVisible())
          await p.click(".railToggle");
        await p.click('[data-tool="' + id + '"]');
        await p.waitForTimeout(350);
      };
      await tool("entry");
      const ledger = p.frameLocator("iframe[title=Ledger]");
      await ledger.locator("#entry").waitFor();
      await shot("entry");
      assert.equal(
        await ledger.locator("html").getAttribute("data-theme"),
        "dark",
      );
      await p.click(".themeToggle");
      assert.equal(
        await ledger.locator("html").getAttribute("data-theme"),
        "light",
      );
      await shot("light");
      await tool("folder");
      const gallery = p.frameLocator("iframe[data-editor]");
      await gallery.locator("#titleTa").scrollIntoViewIfNeeded();
      await shot("gallery");
      for (const id of ["titleTa", "titleEn"]) {
        const field = await gallery.locator("#" + id).boundingBox(),
          mic = await gallery.locator("#" + id + " + button").boundingBox();
        assert(Math.abs(field.y - mic.y) < 5);
      }
      await p.click(".themeToggle");
      await tool("profile");
      await shot("profile");
      await tool("staff");
      await p.click(".staffActions .primary");
      await p.locator(".staffPanel form").waitFor();
      await shot("user");
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      console.log("Theme and layout passed", native);
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 250));
  process.exitCode = 1;
});
