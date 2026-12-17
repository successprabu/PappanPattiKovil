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
    const paths = [
      "history",
      "pooja",
      "festivals",
      "donations",
      "contact",
      "announcements",
      "special",
      "deities",
      "login",
      "gallery",
      "guide",
      "",
    ];
    for (const width of [360, 1920]) {
      await p.setViewportSize({ width, height: width === 360 ? 800 : 1080 });
      const images = new Set();
      for (const slug of paths) {
        await p.goto(base + "/" + (slug ? slug + "/" : ""), {
          waitUntil: "load",
        });
        for (const lang of ["ta", "en"]) {
          await p.waitForSelector("html[lang=" + lang + "]");
          await p.evaluate(() => document.fonts.ready);
          assert.equal(
            await p.evaluate(() => document.body.scrollWidth),
            width,
            slug + " " + lang,
          );
          if (slug && slug !== "guide") {
            const layout = await p
              .locator(".pageSpread,.galleryPage")
              .boundingBox();
            assert.equal(layout.width, width);
            if (slug !== "gallery") {
              const src = await p
                .locator(".pageArt img")
                .evaluate(async (img) => {
                  await img.decode();
                  return img.src;
                });
              images.add(src);
            }
          }
          await p.click(".language");
        }
      }
      assert.equal(images.size, 9);
      console.log("Layout passed", width);
    }
  } finally {
    await b.close();
  }
})();
