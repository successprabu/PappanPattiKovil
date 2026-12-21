// Run only against a disposable copy of out/ with a fresh published directory.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const base = "http://127.0.0.1:4193",
  endpoint = base + "/publish.php";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const get = async () => (await fetch(endpoint)).json();
    const initial = await get();
    assert(!initial.content.generation);
    assert.equal(
      (await fetch(endpoint + "?action=save", { method: "POST", body: "{}" }))
        .status,
      403,
    );
    const p = await browser.newPage(),
      guest = await browser.newPage();
    for (const page of [p, guest]) {
      page.setDefaultTimeout(10000);
      page.on("pageerror", (err) => console.error(err.message));
      page.on("dialog", async (d) => {
        console.error(d.message());
        await d.dismiss();
      });
    }
    await guest.goto(base);
    await p.goto(base + "/login/", { waitUntil: "networkidle" });
    await p.fill("[name=user]", "admin");
    await p.fill(
      "[name=password]",
      JSON.parse(fs.readFileSync(process.env.ROLE_FILE)).admin,
    );
    await p.click(".access .primary");
    await p.click('[data-tool="folder"]');
    const e = p.frameLocator('iframe[title="Website editor"]'),
      f = (id) => e.locator("#" + id);
    await f("homeTitle0").fill("கோயில்");
    await f("homeTitle1").fill("Test Temple");
    await f("notice0").fill("புதிய அறிவிப்பு");
    await f("notice1").fill("New notice");
    await f("titleEn").fill("Test gallery");
    await f("gallery").setInputFiles("public/bell.png");
    await f("media img").waitFor();
    await f("imagePage").selectOption("history");
    await f("pageUpload").setInputFiles("public/kolam.png");
    await f("media img").waitFor();
    await f("imagePage").selectOption("headers");
    await f("headers").setInputFiles(["public/192.png", "public/512.png"]);
    await f("media img").nth(1).waitFor();
    await e.getByText("Later", { exact: true }).first().click();
    await f("media input").nth(1).setInputFiles("public/lamp.png");
    assert.equal((await get()).revision, initial.revision);
    const request = p.waitForRequest(
      (r) => r.url() === endpoint + "?action=save",
    );
    await f("saveLive").click();
    const signed = await request;
    await e.getByText(/Published\. Visitors/).waitFor();
    const { content, revision, persistent } = await get();
    assert.equal(persistent, true);
    for (const list of [
      content.headers,
      content.gallery,
      content.pageImages.history,
    ])
      for (const [i, src] of list.entries())
        list[i] = src.replace("/published/", "/publish.php?photo=");
    assert.equal(content.headers.length, 2);
    assert.equal(content.galleryEn[0], "Test gallery");
    assert.equal(
      (
        await fetch(endpoint + "?action=save", {
          method: "POST",
          body: signed.postDataBuffer(),
          headers: {
            "x-revision": initial.revision,
            "x-signature": signed.headers()["x-signature"],
          },
        })
      ).status,
      409,
    );
    assert.equal((await fetch(endpoint + "?since=" + revision)).status, 204);
    await guest.evaluate(() => window.dispatchEvent(new Event("focus")));
    await guest.getByText("புதிய அறிவிப்பு", { exact: false }).first().waitFor();
    const home = async (i) =>
      guest.waitForFunction(
        (src) =>
          document
            .querySelector("section[style]")
            ?.style.backgroundImage.includes(src),
        content.headers[i],
      );
    await home(0);
    await home(1);
    await guest.click(".pauseSlides");
    await guest.click(".language");
    await guest.getByText("New notice", { exact: false }).first().waitFor();
    await guest.goto(base + "/gallery/");
    await guest
      .locator('.galleryPage img[src="' + content.gallery[0] + '"]')
      .first()
      .waitFor();
    await guest.goto(base + "/history/");
    await guest
      .locator('.pageArt img[src="' + content.pageImages.history[0] + '"]')
      .waitFor();
    await guest.waitForFunction(
      () => document.querySelector(".pageArt img").naturalWidth > 0,
    );
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 850 },
      isMobile: true,
    });
    mobile.setDefaultTimeout(12000);
    await mobile.addInitScript(() => (window.androidBridge = {}));
    await mobile.goto(base + "/index.html");
    await mobile
      .locator('.phoneHero img[src="' + content.headers[0] + '"]')
      .waitFor();
    await mobile
      .locator('.phoneHero img[src="' + content.headers[1] + '"]')
      .waitFor();
    assert.equal(await mobile.innerText(".phoneHero h1"), "கோயில்");
    await e.getByText("Remove", { exact: true }).first().click();
    await f("saveLive").click();
    await e.getByText(/Published\. Visitors/).waitFor();
    assert.deepEqual(
      (await get()).content.headers,
      content.headers
        .slice(1)
        .map((src) => src.replace("/publish.php?photo=", "/published/")),
    );
    await mobile.reload({ waitUntil: "networkidle" });
    await mobile
      .locator('.phoneHero img[src="' + content.headers[1] + '"]')
      .waitFor();
    assert.equal(await mobile.locator(".phoneHero .pauseSlides").count(), 0);
    console.log(
      "Verified mobile rotation, editing again, removal and single photo display",
    );
    console.log(
      "Verified private drafts, signed publication, replay and unsigned rejection, bilingual updates, slideshow, gallery and history",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 500));
  process.exitCode = 1;
});
