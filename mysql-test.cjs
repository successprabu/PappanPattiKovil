// Use only a disposable empty PHP installation (JSON or MySQL).
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const roles = JSON.parse(fs.readFileSync(process.env.ROLE_FILE));
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const port = process.env.TEST_PORT || "4195";
    const url = "http://127.0.0.1:" + port;
    const denied = await fetch(url + "/books.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    assert.equal(denied.status, 403);
    async function open(user, first = false) {
      const p = await browser.newPage({ serviceWorkers: "block" });
      p.setDefaultTimeout(15000);
      p.on("dialog", (d) => d.accept());
      p.on("pageerror", (e) => console.error(e.message));
      await p.route("http://127.0.0.1:4193/**", async (r) =>
        r.fulfill({
          response: await r.fetch({
            url: r
              .request()
              .url()
              .replace(":4193", ":" + port),
          }),
        }),
      );
      await p.goto("http://127.0.0.1:4193/login/", {
        waitUntil: "networkidle",
      });
      await p.fill("[name=user]", user);
      await p.fill("[name=password]", roles[user]);
      await p.click(".access .primary");
      await p.click('[data-tool="entries"]');
      const f = p.frameLocator('iframe[title="Ledger"]');
      if (first) {
        await p.click('[data-tool="csv"]');
        await f.getByText(/Earlier records •/).click();
        const crypto = require("node:crypto"),
          salt = crypto.randomBytes(16),
          iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv(
          "aes-256-gcm",
          crypto.pbkdf2Sync("temporary-book-1234", salt, 600000, 32, "sha256"),
          iv,
        );
        const data = Buffer.concat([
          cipher.update("[]"),
          cipher.final(),
          cipher.getAuthTag(),
        ]);
        await f
          .locator("#backup")
          .setInputFiles({
            name: "previous.vault",
            mimeType: "application/json",
            buffer: Buffer.from(
              JSON.stringify({ salt: [...salt], iv: [...iv], data: [...data] }),
            ),
          });
      } else await f.getByText(/Protected entries/).waitFor();
      await f.locator("#password").fill("temporary-book-1234");
      await f.locator("#login button:not([type=button])").click();
      await f.locator("#entries").waitFor();
      return { f, p };
    }
    async function add({ f }, amount) {
      await f.locator("#startEntry").click();
      for (const [key, value] of Object.entries({
        category: "Flowers",
        description: "Sample purchase",
        amount,
      }))
        await f.locator("#entry [name=" + key + "]").fill(value);
      await f.locator("#postEntry").click();
    }
    const a = await open("admin", true);
    await add(a, "100");
    await a.p.click('[data-tool="csv"]');
    await a.f.locator("#shareBook").click();
    await a.f.getByText(/✓ Saved •/).waitFor();
    const b = await open("treasurer");
    assert.equal(await b.f.locator(".entryCard").count(), 1);
    await add(b, "200");
    await b.f.getByText(/✓ Saved •/).waitFor();
    await a.p.click('[data-tool="entries"]');
    await add(a, "300");
    await a.f.getByText(/Another copy was saved first/).waitFor();
    const c = await open("admin");
    assert.equal(await c.f.locator(".entryCard").count(), 2);
    assert.match(await c.f.locator(".entryCard").first().innerText(), /200/);
    console.log(
      "Encrypted first import, cross-role access, conflict rejection, clean reopen and unauthenticated denial passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 400));
  process.exitCode = 1;
});
