const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const password = JSON.parse(
    fs.readFileSync(process.env.ROLE_FILE, "utf8"),
  ).admin;
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const base = "http://127.0.0.1:4173";
    for (const native of [false, true]) {
      const p = await browser.newPage({
        serviceWorkers: "block",
        viewport: { width: native ? 390 : 1440, height: 850 },
        isMobile: native,
        hasTouch: native,
      });
      const errors = [];
      p.on("pageerror", (error) => errors.push(error.message));
      p.on("dialog", (d) => d.accept());
      p.setDefaultTimeout(15000);
      if (native) await p.addInitScript(() => (window.androidBridge = {}));
      const suffix = native ? "index.html" : "";
      await p.goto(base + "/login/" + suffix, { waitUntil: "networkidle" });
      await p.fill("[name=user]", "admin");
      await p.fill("[name=password]", password);
      await p.click(".access .primary");
      await p.click('[data-tool="folder"]');
      const frame = p.frameLocator('iframe[title="Website editor"]');
      await frame.locator("#notice0").waitFor();
      await frame.locator("#titleTa").fill("கோயில்");
      await frame.locator("#titleEn").fill("Temple Exterior View");
      const upload = frame.locator("#gallery");
      await upload.setInputFiles({
        name: "broken.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("invalid"),
      });
      await frame.locator("#publish:enabled").waitFor();
      assert.equal(
        await frame.locator("#titleEn").inputValue(),
        "Temple Exterior View",
      );
      await upload.setInputFiles("public/512.png");
      await frame.locator("#media .photoTitles").first().waitFor();
      assert.equal(await frame.locator("#titleTa").inputValue(), "");
      assert.equal(await frame.locator("#titleEn").inputValue(), "");
      await frame.locator("#previewGallery").click();
      await p.waitForSelector(".draftBar");
      assert.equal(await p.innerText(".galleryCaption"), "கோயில்");
      await p.click(".language");
      await p.waitForSelector("html[lang=en]");
      assert.equal(
        await p.innerText(".galleryCaption"),
        "Temple Exterior View",
      );
      await p.click(".draftBar button");
      assert.equal(await p.locator(".galleryCaption").count(), 0);
      await p.click(".draftBar button");
      await p.click(".draftBar button:last-child");
      await frame.locator("#gallery").waitFor();
      const pending = p.waitForEvent("download");
      await frame.locator("#publish").click();
      const json = JSON.parse(
        fs.readFileSync(await (await pending).path(), "utf8"),
      );
      await p.click(
        (native ? ".phoneTabs" : "nav") + ' a[href="/gallery/' + suffix + '"]',
      );
      await p.waitForSelector(".draftBar");
      assert.equal(
        await p.getAttribute(".largePhoto", "src"),
        json.gallery.at(-1),
      );
      const guest = await browser.newPage({ serviceWorkers: "block" });
      await guest.goto(base + "/gallery/", { waitUntil: "networkidle" });
      assert.equal(await guest.locator(".draftBar,.galleryCaption").count(), 0);
      await guest.route("**/content.json", (r) => r.fulfill({ json }));
      await guest.reload({ waitUntil: "networkidle" });
      assert.equal(await guest.innerText(".galleryCaption"), "கோயில்");
      assert.equal(
        await guest.getAttribute(".largePhoto", "src"),
        json.gallery.at(-1),
      );
      assert.deepEqual(errors, []);
      await guest.close();
      await p.close();
      console.log(
        "Draft, public comparison, export and simulated publication passed",
        native ? "Android" : "website",
      );
    }
  } finally {
    await browser.close();
  }
})();
