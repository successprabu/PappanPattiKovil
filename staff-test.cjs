// Run only on an empty disposable PHP server. Creates a shared book and staff user.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const host = "http://127.0.0.1:" + Number(process.env.TEST_PORT);
const { admin } = JSON.parse(fs.readFileSync(process.env.ROLE_FILE));
const password = require("node:crypto").randomBytes(24).toString("hex");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    async function login(user, mobile = false) {
      const p = await b.newPage({
        serviceWorkers: "block",
        viewport: { width: mobile ? 360 : 1300, height: 850 },
      });
      if (mobile) await p.addInitScript(() => (window.androidBridge = {}));
      p.setDefaultTimeout(7000);
      p.on("dialog", (d) => d.accept());
      p.on("pageerror", (e) => console.error(e.message.slice(0, 90)));
      await p.route("http://127.0.0.1:4193/**", async (r) =>
        r.fulfill({
          response: await r.fetch({
            url: r.request().url().replace("http://127.0.0.1:4193", host),
          }),
        }),
      );
      await p.goto("http://127.0.0.1:4193/login/", {
        waitUntil: "networkidle",
      });
      await p.fill("[name=user]", user);
      await p.fill("[name=password]", user === "admin" ? admin : password);
      await p.click(".access .primary");
      await p.locator("[data-tool=entries]").first().waitFor();
      return p;
    }
    const a = await login("admin");
    await a.click("[data-tool=staff]");
    await a.click(".staffActions .primary");
    await a.fill(".staffPanel [name=user]", "finance01");
    await a.fill(".staffPanel [name=name]", "Temple finance");
    await a.fill(".staffPanel [name=password]", password);
    await a.selectOption(".staffPanel select", "treasurer");
    await a.click(".staffPanel form .primary");
    await a.locator(".staffRow").waitFor();
    console.log("Staff form and list passed");
    const frame = (p) => p.frameLocator('iframe[title="Ledger"]');
    await a.click("[data-tool=entries]");
    const f = frame(a);
    await f.locator("#startEntry").waitFor();
    assert(await f.locator("#login").isHidden());
    assert(await f.locator("#entry").isHidden());
    await f.locator("#startEntry").click();
    for (const [k, v] of Object.entries({
      category: "Flowers",
      description: "First record",
      amount: "125",
    }))
      await f.locator("#entry [name=" + k + "]").fill(v);
    await f.locator("#postEntry").click();
    await f.locator(".entryCard").waitFor();
    await f.getByText(/✓ Saved/).waitFor();
    console.log("Shared save passed");
    const m = await login("finance01", true);
    assert.equal(await m.locator("[data-tool=staff]").count(), 0);
    await m.click("[data-tool=entries]");
    const mf = frame(m);
    await mf.locator(".entryCard").waitFor();
    await mf.getByText(/Details •/).click();
    await mf.locator("dialog[open]").getByText("First record").waitFor();
    await mf
      .locator("dialog[open]")
      .getByText(/Edit •/)
      .click();
    await mf.locator("#entry [name=amount]").fill("170");
    await mf.locator("#postEntry").click();
    await mf.getByText(/✓ Saved/).waitFor();
    const x = await login("finance01");
    const xf = frame(x);
    await xf.locator(".entryCard").waitFor();
    assert.match(await xf.locator(".entryCard").innerText(), /170/);
    await xf.getByText(/Details •/).click();
    await xf.getByText(/Delete •/).click();
    await xf.getByText(/✓ Saved/).waitFor();
    await xf.locator("#entryFilter").selectOption("Deleted");
    await xf.getByText(/Restore •/).click();
    await xf.getByText(/✓ Saved/).waitFor();
    await f.getByText(/Refresh •/).click();
    await f.locator(".entryCard").filter({ hasText: "170" }).waitFor();
    console.log("Mobile reopen, edit, delete and restore passed");
    const post = async (path, data, status, token = "") => {
      const r = await fetch(host + "/" + path + ".php", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Book-Token": token },
        body: JSON.stringify(data),
      });
      assert.equal(r.status, status);
      return r.json();
    };
    const credentials = { user: "finance01", password };
    const { bookToken } = await post("account", credentials, 200);
    await post("books", { op: "staff" }, 403, bookToken);
    await a.click("[data-tool=staff]");
    await a.locator(".staffRow button").last().click();
    await a.getByText(/Inactive|முடக்கப்பட்டது/).waitFor();
    await post("account", credentials, 403);
    await post("books", { op: "open" }, 403, bookToken);
    console.log("Permissions and deactivation passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 340));
  process.exitCode = 1;
});
