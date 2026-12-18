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
    await p.click(".utility a[href='/login/']");
    await p.fill("[name=user]", "demo");
    await p.fill("[name=password]", "wrong");
    await p.click(".access .primary");
    await p.waitForSelector(".access [role=alert]");
    await p.fill("[name=password]", "Kovil123");
    await p.click(".access .primary");
    await p.click(".access .primary");
    assert.match(await p.innerText(".access strong"), /850/);
    assert.equal(await p.locator(".changes details").count(), 9);
    await p.click(".language");
    await p.waitForSelector("html[lang=ta]");
    assert.match(await p.innerText(".changes h3"), /புதிய மாற்றங்கள்/);
    await p.click(".language");
    await p.waitForSelector("html[lang=en]");
    await p.emulateMedia({ media: "print" });
    assert.equal(await p.locator(".printCopy h4:visible").count(), 9);
    assert(!(await p.isVisible(".access ol")));
    await p.pdf({
      path: require("path").join(require("os").tmpdir(), "changes-test.pdf"),
      format: "A4",
    });
    await p.emulateMedia({ media: "screen" });
    await p.click(".access .exit");
    assert.equal(await p.locator(".changes").count(), 0);
    await p.waitForSelector(".access form");
    await p.click(".crumb a");
    const download = p.waitForEvent("download");
    await p.click("header .utility a[download]");
    const file = await (await download).path();
    const fs = require("node:fs");
    assert(
      fs
        .readFileSync(file)
        .equals(fs.readFileSync("public/downloads/Ochandamman-test.apk")),
    );
    console.log("Demo login and APK download passed");
  } finally {
    await b.close();
  }
})();
