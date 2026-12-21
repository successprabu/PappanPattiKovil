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
    const header = await p.locator("header").elementHandle();
    await p.click(".language");
    await p.click(".themeToggle");
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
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
        await p.waitForSelector(
          'nav a[aria-current="page"][href="' +
            url +
            '"], main article, main #guide',
          { state: "attached" },
        );
        await p.waitForFunction(
          (path) =>
            document
              .querySelector(".crumb")
              ?.innerText.includes(document.title.split(" | ")[0]) &&
            location.pathname === path,
          url,
        );
        assert(await header.evaluate((el) => el.isConnected));
        assert.equal(await p.getAttribute("html", "lang"), "en");
        assert.equal(await p.getAttribute("html", "data-theme"), "dark");
        assert.equal(await p.locator("dialog").count(), 0);
        assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
      }
      console.log("Navigation passed", width);
    }
    await p.setViewportSize({ width: 1440, height: 800 });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.click('nav a[href="/history/"]');
    await p.click('nav a[href="/pooja/"]');
    await p.goBack();
    await p.waitForSelector('nav a[aria-current="page"][href="/history/"]');
    await p.goForward();
    await p.waitForSelector('nav a[aria-current="page"][href="/pooja/"]');
    assert(await header.evaluate((el) => el.isConnected));
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
