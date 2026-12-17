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
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:4173", { waitUntil: "networkidle" });
    await p.screenshot({
      path: require("path").join(require("os").tmpdir(), "screen.png"),
    });
    await p.click(".language");
    await p.waitForSelector("html[lang=en]");
    await p.click(".actions a");
    await p.waitForURL("**/history/");
    await p.goBack({ waitUntil: "networkidle" });
    await p.waitForSelector(".place");
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForSelector("html[lang=en]");
    await p.click(".language");
    for (const width of [320, 390, 800, 1200, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      console.log(width, await p.evaluate(() => document.body.scrollWidth));
    }
    await p.context().setOffline(true);
    await p.reload();
    await p.waitForSelector("h1");
    await p.context().setOffline(false);
    await p.goto("http://127.0.0.1:4174");
    await p.fill("#password", "test-password-only");
    await p.click("#login button");
    for (const [name, value] of Object.entries({
      date: "2025-10-01",
      category: "Test",
      description: "பூஜை",
      amount: "123.45",
    }))
      await p.fill("[name=" + name + "]", value);
    await p.click("#entry button");
    const pending = p.waitForEvent("download");
    await p.click("#save");
    const file = await (await pending).path();
    await p.reload();
    await p.setInputFiles("#backup", file);
    await p.fill("#password", "test-password-only");
    await p.click("#login button");
    await p.waitForSelector("tbody td");
    assert.match(await p.innerText("#total"), /123.45/);
    console.log("passed");
  } finally {
    await b.close();
  }
})();
