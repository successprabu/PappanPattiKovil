const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const pw = JSON.parse(fs.readFileSync(process.env.ROLE_FILE, "utf8"));
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const mobile of [false, true]) {
      const p = await browser.newPage({
        isMobile: mobile,
        hasTouch: mobile,
        viewport: { width: mobile ? 390 : 1680, height: 860 },
        serviceWorkers: "block",
      });
      if (mobile)
        await p.addInitScript(() => {
          window.androidBridge = {};
        });
      await p.clock.install();
      p.on("pageerror", (e) => console.error(e.message));
      p.setDefaultTimeout(12000);
      const suffix = mobile ? "index.html" : "";
      await p.goto("http://127.0.0.1:4173/login/" + suffix, {
        waitUntil: "networkidle",
      });
      const submit = async (password) => {
        await p.fill("[name=user]", "admin");
        await p.fill("[name=password]", password);
        await p.click(".access .primary");
      };
      await submit(pw.editor);
      await p.waitForSelector(".access [role=alert]");
      assert.equal(await p.locator(".workspace").count(), 0);
      await submit(pw.admin);
      await p.click('[data-tool="folder"]');
      const frame = p.frameLocator('iframe[title="Website editor"]');
      await frame.locator("#notice0").waitFor();
      await frame.locator("#titleEn").fill("Unsaved title");
      assert.doesNotMatch(
        await frame.locator("body").innerText(),
        /content\.json|\.vault|ZIP|Hostinger/,
      );
      const big = Buffer.concat([
        fs.readFileSync("public/512.png"),
        Buffer.alloc(2100000),
      ]);
      await frame.locator("#gallery").setInputFiles({
        name: "large.png",
        mimeType: "image/png",
        buffer: big,
      });
      await frame
        .locator('#media img[src^="data:image/jpeg"]')
        .first()
        .waitFor();
      if (mobile) await p.tap(".phoneTabs a:last-child");
      await p.click(
        (mobile ? ".phoneMenu" : "nav") + ' a[href="/history/' + suffix + '"]',
      );
      await p.waitForSelector(".landing");
      await p.click(mobile ? ".phoneTabs a:first-child" : ".brand");
      await p.waitForSelector(".place");
      await p.goBack();
      await p.waitForSelector(".landing");
      await p.click(
        (mobile ? ".phoneTabs" : "header") + ' a[href="/login/' + suffix + '"]',
      );
      await p.waitForSelector(".workspace");
      if (mobile) await p.tap('[data-tool="folder"]');
      assert.equal(
        await frame.locator("#titleEn").inputValue(),
        "Unsaved title",
      );
      console.log("Workspace preserved", mobile);
      await p.clock.fastForward(56 * 60000);
      await p.waitForSelector(".idleWarning");
      await frame.locator("#titleTa").click();
      await p.waitForSelector(".idleWarning", { state: "hidden" });
      await p.clock.fastForward(59 * 60000);
      await p.waitForSelector(".workspace");
      await p.clock.fastForward(61000);
      await p.waitForSelector("[name=user]");
      assert.equal(await p.locator(".workspace iframe").count(), 0);
      await p.goBack();
      await p.goForward();
      await p.waitForSelector("[name=user]");
      assert.equal(await p.locator(".workspace").count(), 0);
      console.log(
        "Role validation, large image and idle checks passed",
        mobile,
      );
      for (const user of ["editor", "treasurer"]) {
        await p.fill("[name=user]", user);
        await p.fill("[name=password]", pw[user]);
        await p.click(".access .primary");
        await p.waitForSelector(".workspace");
        if (user === "treasurer") {
          await p.click('[data-tool="entry"]');
          const ledger = p.frameLocator('iframe[title="Ledger"]');
          await ledger.locator("#password").waitFor();
          await p.clock.fastForward(56 * 60000);
          await ledger.locator("#password").click();
          await p.waitForSelector(".idleWarning", { state: "hidden" });
        }
        await p.click(mobile ? ".phoneTabs a:first-child" : ".brand");
        await p.waitForSelector(".place");
        await p.clock.fastForward(61 * 60000);
        await p.waitForSelector(".workspace", { state: "detached" });
        await p.click(
          (mobile ? ".phoneTabs" : "header") +
            ' a[href="/login/' +
            suffix +
            '"]',
        );
        await p.waitForSelector("[name=user]");
        console.log(user, "idle sign-out from home passed", mobile);
      }
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
