const { chromium } = require("playwright");
const assert = require("assert");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(14000);
    const passwords = JSON.parse(
      require("fs").readFileSync(process.env.ROLE_FILE, "utf8"),
    );
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    await p.goto("http://127.0.0.1:4173", { waitUntil: "networkidle" });
    await p.click(".language");
    await p.click(".utility a[href='/login/']");
    await p.fill("[name=user]", "demo");
    await p.fill("[name=password]", "wrong");
    await p.click(".access .primary");
    await p.waitForSelector(".access [role=alert]");
    for (const user of ["editor", "treasurer", "admin"]) {
      await p.fill("[name=user]", user);
      await p.fill("[name=password]", passwords[user]);
      await p.click(".access .primary");
      await p.waitForSelector(".deskMenu");
      assert.equal(
        await p.locator('[data-tool="folder"]').count(),
        Number(user !== "treasurer"),
      );
      assert.equal(
        await p.locator('[data-tool="entry"]').count(),
        Number(user !== "editor"),
      );
      if (user === "treasurer")
        await p.click('.deskMenu button:has-text("Profile")');
      await p.fill(".profile input", "Test name");
      await p.click(".profile .primary");
      assert.equal(await p.innerText(".deskTop strong"), "Test name");
      if (user !== "treasurer") {
        await p.click('[data-tool="folder"]');
        const editor = p.frameLocator('iframe[title="Website editor"]');
        await editor.locator("#folder").waitFor();
        await editor.locator("#notice0").waitFor();
        await editor.locator("#titleTa").fill("திருவிழா");
        await editor.locator("#titleEn").fill("Festival");
        await editor.locator("#gallery").setInputFiles("public/192.png");
        await editor.locator("#media .photoTitles input").first().waitFor();
        const exported = p.waitForEvent("download");
        await editor.locator("#publish").click();
        const path = await (await exported).path();
        const content = JSON.parse(require("fs").readFileSync(path, "utf8"));
        assert.equal(content.galleryEn.at(-1), "Festival");
        assert.equal(content.galleryTa.at(-1), "திருவிழா");
        await editor.locator("#source").setInputFiles(path);
        await editor.locator("#galleryStart").waitFor();
        await p.click('[data-tool="newEvent"]');
        await editor.locator("#newEvent").click();
        await editor.locator("#events select").first().waitFor();
      }
      if (user !== "editor") {
        await p.click('[data-tool="period"]');
        const book = p.frameLocator('iframe[title="Ledger"]');
        await book.locator("#password").fill("synthetic-new-book");
        await book.locator("#login button:not([type=button])").click();
        await book.locator("#excel").waitFor();
        await p.click('[data-tool="directory"]');
        await book.locator("#personName").waitFor();
        await p.click('[data-tool="csv"]');
        await book.locator("#csv").waitFor();
        await book.locator("#lock").click();
        await book.locator("#password").waitFor();
      }
      if (user !== "admin") {
        p.once("dialog", (d) => d.accept());
        await p.click(".exit");
        await p.waitForSelector("[name=user]");
        assert.equal(await p.locator(".workspace iframe").count(), 0);
      }
      console.log(user, "passed");
    }
    assert.deepEqual(errors, []);
    await p.click('[data-tool="help"]');
    assert.equal(await p.innerText(".changes h3"), "Help");
    assert.equal(
      await p.locator(".changes details").count(),
      require("./app/changes.json").length,
    );
    await p.click(".language");
    await p.waitForSelector("html[lang=ta]");
    assert.match(await p.innerText(".changes h3"), /^உதவி$/);
    await p.click(".language");
    await p.waitForSelector("html[lang=en]");
    await p.emulateMedia({ media: "print" });
    assert.equal(
      await p.locator(".printCopy h4:visible").count(),
      require("./app/changes.json").length,
    );
    assert(!(await p.isVisible(".access ol")));
    await p.pdf({
      path: require("path").join(require("os").tmpdir(), "changes-test.pdf"),
      format: "A4",
    });
    await p.emulateMedia({ media: "screen" });
    p.once("dialog", (d) => d.accept());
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
    console.log("Role login and APK download passed");
  } finally {
    await b.close();
  }
})();
