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
    for (const width of [320, 700, 1151, 1280, 1440, 1886]) {
      await p.setViewportSize({ width, height: width === 700 ? 340 : 750 });
      for (const lang of ["ta", "en"]) {
        await p.waitForSelector("html[lang=" + lang + "]");
        if (width <= 1150) await p.click(".mobile");
        await p.click(".guideLink");
        assert.equal(
          await p.locator("nav button:first-of-type + .guideLink").count(),
          1,
        );
        assert.match(
          await p.innerText(".place"),
          lang === "ta"
            ? /மதுரை மாவட்டம், தமிழ்நாடு/
            : /Madurai District, Tamil Nadu/,
        );
        assert.equal(await p.locator("#guide figure, summary img").count(), 0);
        await p.waitForFunction(
          () =>
            document.querySelector("#guide").getBoundingClientRect().top < 150,
        );
        assert(
          await p.evaluate(
            () =>
              document.querySelector("#guide").getBoundingClientRect().top >=
              document.querySelector("header").offsetHeight,
          ),
        );
        for (const s of await p.locator(".chapters details summary").all())
          if (!(await s.evaluate((e) => e.parentElement.open))) await s.click();
        await p.locator("#guide dd:visible").nth(20).waitFor();
        assert.equal(await p.locator(".chapterArt img").count(), 6);
        await p.evaluate(() =>
          Promise.all(
            [...document.querySelectorAll(".chapterArt img")].map((img) => {
              img.loading = "eager";
              return img.decode();
            }),
          ),
        );
        await p.evaluate(() =>
          Promise.all(
            document.getAnimations().map((a) => a.finished.catch(() => {})),
          ),
        );
        for (const row of await p.locator(".chapterBody").all()) {
          const text = await row.locator("dl").boundingBox(),
            art = await row.locator("img").boundingBox();
          assert(
            width > 760
              ? art.x >= text.x + text.width
              : art.y >= text.y + text.height,
          );
        }
        assert.equal(await p.locator("#guide dd:visible").count(), 21);
        assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
        assert.match(
          await p.innerText("#guide"),
          lang === "ta" ? /வாலாந்தூர்/ : /Valandur/,
        );
        await p.click(".language");
        if (width <= 1150) await p.click(".mobile");
        await p.click("nav a");
      }
      console.log("guide passed", width);
    }
  } finally {
    await b.close();
  }
})();
