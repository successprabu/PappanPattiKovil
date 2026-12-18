const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "block",
    });
    // Exercise the Android-specific bundled HTML routes in a touch browser.
    await page.addInitScript(() => {
      window.androidBridge = {};
    });
    page.setDefaultTimeout(10000);
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 760 });
      await page.goto("http://127.0.0.1:4173/index.html");
      const login = page.locator('.phoneTabs a[href="/login/index.html"]');
      await login.waitFor();
      await page.waitForSelector(".phoneHome");
      assert.equal(await page.locator("footer").count(), 0);
      await page.tap('.phoneTabs a[href="/guide/index.html"]');
      await page.waitForSelector("#guide details[open]");
      assert.equal(await page.locator("#guide details[open]").count(), 6);
      await page.locator("#guide summary").first().tap();
      assert.equal(await page.locator("#guide details[open]").count(), 5);
      await page.tap(".phoneTabs a:first-child");
      await page.tap(".phoneTabs a:last-child");
      await page.waitForSelector(".phoneMenu");
      await page.tap(".phoneMenu a:first-of-type");
      await page.waitForSelector(".landing");
      await page.tap(".phoneBar button:first-child");
      await page.waitForSelector(".phoneMenu");
      await page.goBack();
      await page.waitForSelector(".phoneHome");
      if (width === 390) await page.tap(".language");
      assert.equal(await page.locator("header [download]").count(), 0);
      assert((await login.boundingBox()).height >= 48);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.evaluate(() => scrollTo(0, 480));
      await login.tap();
      await page.waitForURL("**/login/index.html");
      await page.fill("[name=user]", "admin");
      await page.fill(
        "[name=password]",
        JSON.parse(require("fs").readFileSync(process.env.ROLE_FILE, "utf8"))
          .admin,
      );
      await page.tap(".access .primary");
      await page.tap('[data-tool="help"]');
      await page.waitForSelector(".changes");
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      console.log("Touch login passed", width);
    }
  } finally {
    await browser.close();
  }
})();
