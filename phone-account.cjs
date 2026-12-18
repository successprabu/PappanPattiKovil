const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const credentials = JSON.parse(
    fs.readFileSync(process.env.ROLE_FILE, "utf8"),
  );
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "block",
    });
    await p.addInitScript(() => (window.androidBridge = {}));
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(15000);
    await p.goto("http://127.0.0.1:4173/login/index.html", {
      waitUntil: "networkidle",
    });
    const screen = async (name) => {
      await p.waitForTimeout(350);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
      if (process.env.SCREEN_DIR)
        await p.screenshot({
          path: process.env.SCREEN_DIR + "/" + name + ".png",
        });
    };
    const finance = ["entries", "entry", "directory", "period", "csv"],
      content = ["fields", "newEvent", "folder"];
    for (const [user, width, expected] of [
      ["admin", 390, [...finance, ...content]],
      ["editor", 320, content],
      ["treasurer", 390, finance],
    ]) {
      await p.setViewportSize({ width, height: 844 });
      if (user === "treasurer") await p.tap(".language");
      await p.fill("[name=user]", user);
      await p.fill("[name=password]", credentials[user]);
      await p.tap(".access .primary");
      await p.waitForSelector(".accountCard");
      assert.deepEqual(
        await p
          .locator(".accountGroup button")
          .evaluateAll((btns) => btns.map((b) => b.dataset.tool)),
        expected,
      );
      if (user === "editor") {
        await p.goForward();
        await p.waitForSelector(".accountGroup");
        assert.equal(await p.locator(".workspace iframe:visible").count(), 0);
      }
      await screen(user + "-tools");
      await p.tap('[data-tool="profile"]');
      await p.fill(
        ".editAccount input",
        user === "admin" ? "கோயில் நிர்வாகம்" : "Temple office",
      );
      await p.tap(".editAccount .primary");
      await p.waitForSelector(".editAccount button:disabled");
      await screen(user + "-profile");
      await p.tap(".phoneBar button:first-child");
      await p.waitForSelector(".accountGroup");
      assert.match(
        await p.innerText(".accountIdentity"),
        /கோயில் நிர்வாகம்|Temple office/,
      );
      await p.tap('[data-tool="' + expected[0] + '"]');
      await p.waitForSelector(".workspace iframe:visible");
      if (user === "treasurer") {
        const frame = p.frameLocator('iframe[title="Ledger"]');
        await frame.locator("#password").fill("synthetic-book-only");
        await frame.locator("#login button:not([type=button])").click();
        for (const [field, value] of Object.entries({
          date: "2026-05-01",
          category: "Donation",
          description: "Synthetic entry",
          amount: "50",
        }))
          await frame.locator('#entry [name="' + field + '"]').fill(value);
        await frame.locator("#postEntry").click();
        await frame.locator("#entryList .entryCard").first().waitFor();
        await frame.getByText(/Saved on this device/).waitFor();
      }
      await p.goBack();
      await p.waitForSelector(".accountGroup");
      await p.tap(".signOut");
      await p.waitForSelector(".signSheet[open]");
      if (user === "treasurer")
        assert.doesNotMatch(
          await p.innerText("#signBody"),
          /unsaved ledger entries/,
        );
      await screen(user + "-confirm");
      await p.tap(".signSheet button:first-child");
      await p.waitForSelector(".signSheet", { state: "hidden" });
      await p.tap(".signOut");
      await p.tap(".signSheet button:last-child");
      await p.waitForSelector("[name=user]");
      assert.equal(await p.locator(".workspace").count(), 0);
      console.log("Account checks passed", user);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
