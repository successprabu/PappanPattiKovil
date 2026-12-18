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
    await p.goto("http://127.0.0.1:4174");
    await p.click("summary");
    for (const [kind, start, end] of [
      ["festival", "2026-05-10", "2026-05-11"],
      ["special", "2026-05-01", "2026-05-02"],
      ["notice", "2026-04-01", "2026-04-30"],
    ]) {
      await p.click("#newEvent");
      const row = p.locator("#events fieldset").last();
      await row.locator("select").selectOption(kind);
      for (const [name, val] of Object.entries({
        start,
        end,
        ta: "தமிழ் " + kind,
        en: "Test " + kind,
      }))
        await row.locator("[name=" + name + "]").fill(val);
    }
    await p.fill("#titleEn", "Festival");
    await p.setInputFiles("#gallery", ["public/192.png", "public/512.png"]);
    await p.locator("#media .photoTitles input").nth(1).fill("Temple");
    await p.getByText("Later", { exact: true }).first().click();
    const pending = p.waitForEvent("download");
    await p.click("#publish");
    const content = JSON.parse(
      require("fs").readFileSync(await (await pending).path(), "utf8"),
    );
    assert.deepEqual(content.galleryEn, ["Festival", "Temple"]);
    assert(content.gallery[0].length > content.gallery[1].length);
    await p.fill("#password", "test-password-only");
    await p.click("#login button");
    await p.waitForSelector("#book:visible");
    await p.evaluate(() =>
      add([
        ["2025-03-31", "Cash", "Opening", "Start", "Income", "500"],
        ["2025-04-01", "Cash", "Flowers", "One", "Expense", "12"],
        ["2025-04-02", "Bank", "Donation", "Two", "Income", "35"],
      ]),
    );
    await p.selectOption("#year", "2025");
    assert.match(
      await p.innerText("#summary"),
      /Opening ₹500.00.*Closing ₹523.00/,
    );
    await p.selectOption("#account", "Cash");
    assert.match(await p.innerText("#summary"), /Closing ₹488.00/);
    const web = await b.newPage({
      serviceWorkers: "block",
      viewport: { width: 375, height: 812 },
    });
    web.setDefaultTimeout(4000);
    await web.route("**/content.json", (route) =>
      route.fulfill({ json: content }),
    );
    await web.clock.setFixedTime(new Date("2026-05-02T18:29:00Z"));
    await web.goto("http://127.0.0.1:4173");
    await web.waitForSelector(".nextFestival");
    assert.match(await web.innerText(".news"), /தமிழ் special/);
    assert.equal(await web.locator("dialog").count(), 0);
    await web.click(".language");
    assert.match(await web.innerText(".nextFestival"), /Test festival/);
    await web.locator(".cards a[href='/gallery/']").click();
    await web.click('[aria-label="Next photo"]');
    assert.match(await web.innerText(".pager"), /2 \/ 2/);
    await web.clock.setFixedTime(new Date("2026-05-02T18:30:00Z"));
    await web.goto("http://127.0.0.1:4173/");
    await web.waitForSelector(".nextFestival");
    assert.equal(await web.locator("dialog[open]").count(), 0);
    await web.click(".news");
    assert.doesNotMatch(
      await web.innerText(".landing"),
      /Test notice|Test special/,
    );
    console.log("phase tests passed");
  } finally {
    await b.close();
  }
})();
