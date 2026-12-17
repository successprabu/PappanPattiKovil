const { chromium } = require("playwright");
const assert = require("assert");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(5000);
    const base = "http://127.0.0.1:4173";
    await p.goto(base, { waitUntil: "networkidle" });
    for (const [width, group] of [
      [1440, "footer .cards"],
      [390, "nav"],
    ]) {
      await p.setViewportSize({ width, height: 800 });
      const urls = await p
        .locator(group + " a")
        .evaluateAll((links) => links.map((a) => a.pathname));
      for (const url of urls.filter((x) => x != "/")) {
        if (width === 390) await p.click(".mobile");
        await p.click(group + ' a[href="' + url + '"]');
        await p.waitForURL(base + url);
        await p.waitForSelector("main article,main #guide");
        assert.equal(await p.locator("dialog").count(), 0);
        assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
      }
      console.log("Navigation passed", width);
    }
  } finally {
    await b.close();
  }
})();
