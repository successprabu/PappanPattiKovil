// UI test with a simulated Android plugin and disposable PHP host.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const password = JSON.parse(
      fs.readFileSync(process.env.ROLE_FILE),
    ).treasurer;
    const p = await browser.newPage({
      viewport: { width: 390, height: 860 },
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(18000);
    await p.addInitScript(() => {
      let saved = { mode: "", user: "" };
      window.androidBridge = {};
      window.Capacitor = {
        PluginHeaders: [
          {
            name: "DeviceLogin",
            methods: ["status", "save", "unlock", "clear"].map((name) => ({
              name,
              rtype: "promise",
            })),
          },
        ],
        nativePromise: async (_, method, options) => {
          if (method === "status")
            return { mode: saved.mode, user: saved.user };
          if (method === "save") {
            saved = options;
            return;
          }
          if (method === "clear") {
            saved = { mode: "", user: "" };
            return;
          }
          if (method === "unlock") {
            if (saved.mode === "pin" && options.pin !== saved.pin)
              throw Error();
            return saved;
          }
        },
      };
    });
    await p.goto("http://127.0.0.1:4193/login/index.html", {
      waitUntil: "networkidle",
    });
    await p.click(".language");
    await p.fill("[name=user]", "treasurer");
    const eye = p.locator(".secret button").first();
    await eye.click();
    assert.equal(await p.getAttribute("[name=password]", "type"), "text");
    await eye.click();
    assert.equal(await p.getAttribute("[name=password]", "type"), "password");
    await p.fill("[name=password]", password);
    await p.click(".access .primary");
    for (const mode of ["pin", "screen"]) {
      await p.click('[data-tool="profile"]');
      await p.selectOption(".deviceLogin select", mode);
      await p.fill("[name=current]", password);
      if (mode === "pin") {
        await p.fill("[name=pin]", "234567");
        await p.fill(".deviceLogin [name=repeat]", "234567");
      }
      await p.click(".quickAction");
      await p.getByText("Quick sign-in enabled.").waitFor();
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.click(".phoneBar button:first-child");
      await p.click(".signOut");
      await p.click(".signSheet button:last-child");
      await p.waitForSelector("[name=user]");
      if (mode === "pin") {
        await p.fill("[name=pin]", "999999");
        await p.click(".quickAction");
        await p.getByText(/Try again or use/).waitFor();
        await p.fill("[name=pin]", "234567");
      }
      await p.click(".quickAction");
      await p.waitForSelector(".accountGroup");
      console.log(mode, "setup and sign-in passed");
    }
    await p.click('[data-tool="entries"]');
    const f = p.frameLocator('iframe[title="Ledger"]');
    await f.locator("#password + button").click();
    assert.equal(await f.locator("#password").getAttribute("type"), "text");
    assert.equal(await f.locator("#login .fieldMic").count(), 1);
    console.log("Password and ledger eye controls passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 400));
  process.exitCode = 1;
});
