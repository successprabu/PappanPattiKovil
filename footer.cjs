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
    await p.goto("http://127.0.0.1:4173", { waitUntil: "networkidle" });
    await p.click(".language");
    await p.click(".guideLink");
    await p.waitForSelector(".guideTools");
    await p.screenshot({
      path: require("path").join(require("os").tmpdir(), "guide.png"),
      fullPage: true,
    });
    assert.equal(await p.locator("footer .cards a").count(), 8);
    assert.equal(
      await p
        .getByRole("link", { name: "MySuccessAI.in" })
        .getAttribute("href"),
      "https://mysuccessai.in/",
    );
    await p.locator("#guide dd:visible").nth(20).waitFor();
    assert.equal(await p.locator("dd:visible").count(), 21);
    await p.click(".guideTools button");
    await p.waitForSelector("dd:visible", { state: "hidden" });
    assert.equal(await p.locator("dd:visible").count(), 0);
    await p.click(".guideTools button");
    await p.locator("#guide dd:visible").nth(20).waitFor();
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.locator("footer").scrollIntoViewIfNeeded();
    await p.waitForFunction(() =>
      [...document.querySelectorAll(".ornament img")].every((el) =>
        el.currentSrc.endsWith(".png"),
      ),
    );
    console.log("footer passed");
  } finally {
    await b.close();
  }
})();
