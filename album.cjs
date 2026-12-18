const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path"),
  assert = require("assert");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "album-"));
  try {
    fs.mkdirSync(dir + "/nested");
    for (const file of ["192.png", "512.png", "temple.webp"])
      fs.copyFileSync("public/" + file, dir + "/nested/" + file);
    fs.copyFileSync("public/192.png", dir + "/duplicate.png");
    const p = await browser.newPage({ serviceWorkers: "block" });
    p.setDefaultTimeout(8000);
    await p.goto("http://127.0.0.1:4174");
    await p.click("summary");
    await p.fill("#titleTa", "திருவிழா");
    await p.fill("#titleEn", "Festival");
    await p.setInputFiles("#folder", dir);
    await p.waitForSelector("#albumExport:enabled");
    assert.equal(
      await p.locator("#albumPreview input[type=checkbox]").count(),
      3,
    );
    await p.locator("#albumPreview input[type=checkbox]").last().uncheck();
    await p.locator("#albumPreview .photoTitles input").nth(2).fill("");
    await p.locator("#albumPreview .photoTitles input").nth(3).fill("Temple");
    const pending = p.waitForEvent("download");
    await p.click("#albumExport");
    const files = require("fflate").unzipSync(
      fs.readFileSync(await (await pending).path()),
    );
    assert.equal(Object.keys(files).length, 5);
    const list = JSON.parse(Buffer.from(files["album.json"]).toString());
    assert.equal(list[0].ta, "திருவிழா");
    assert.equal(list[1].en, "Temple");
    await p.route("**/album*/*jpg", (route) =>
      route.fulfill({
        contentType: "image/jpeg",
        body: Buffer.from(
          files[new URL(route.request().url()).pathname.slice(1)],
        ),
      }),
    );
    await p.route("**/album.json", (route) =>
      route.fulfill({
        contentType: "application/json",
        body: Buffer.from(files["album.json"]),
      }),
    );
    for (const width of [360, 1440]) {
      await p.setViewportSize({ width, height: 800 });
      await p.goto("http://127.0.0.1:4173/gallery/");
      await p.waitForSelector(".titleFilter select");
      await p.locator(".thumbs button").last().click();
      await p.waitForFunction(() =>
        Array.from(document.querySelectorAll(".landing img")).every(
          (i) => i.naturalWidth > 0,
        ),
      );
      assert.match(await p.innerText(".pager"), /2 \/ 2/);
      assert.equal(await p.innerText(".galleryCaption"), "Temple");
      await p.selectOption(".titleFilter select", { index: 1 });
      assert.equal(await p.innerText(".galleryCaption"), "திருவிழா");
      assert.equal(await p.locator(".pager").count(), 0);
      await p.click(".language");
      await p.waitForSelector("html[lang=en]");
      assert.equal(await p.innerText(".galleryCaption"), "Festival");
      await p.click(".language");
      await p.waitForSelector("html[lang=ta]");
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    console.log(
      "Folder selection, ZIP, gallery images and mobile layout passed",
    );
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true });
  }
})();
