// Disposable server only. This test writes to the shared book.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const roles = JSON.parse(
  require("node:fs").readFileSync(process.env.ROLE_FILE),
);
const host = "http://127.0.0.1:" + Number(process.env.TEST_PORT);
async function post(path, body, status = 200, token = "") {
  const res = await fetch(host + "/" + path + ".php", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Book-Token": token },
    body: JSON.stringify(body),
  });
  assert.equal(res.status, status, path + " " + body.op);
  return res.json();
}
(async () => {
  await post("account", { user: "superadmin", password: "incorrect" }, 403);
  for (const user of ["admin", "treasurer", "superadmin"]) {
    const s = await post("account", { user, password: roles[user] });
    const call = (op, params = {}, status = 200) =>
      post("books", { op, ...params }, status, s.bookToken);
    if (user !== "superadmin") {
      for (const op of ["maintenance", "backup", "restore"])
        await call(op, {}, 403);
      continue;
    }
    assert(s.accounts && s.editor);
    const { revision, book } = await call("open");
    assert(revision);
    const id = (await call("backup", { revision })).copies[0];
    const changed = {
      ...book,
      data: require("crypto").randomBytes(50).toString("base64"),
    };
    await call("save", { revision, book: changed });
    await call("restore", { id, revision }, 409);
    await call("restore", { id, revision: revision + 1 });
    assert.deepEqual((await call("open")).book, book);
    assert((await call("maintenance")).history[0].includes("Restored"));
    console.log(
      "Role checks, backup, stale rejection, restore and history passed",
    );
  }
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const mobile of [false, true]) {
      const p = await b.newPage({
        serviceWorkers: "block",
        viewport: { width: mobile ? 360 : 1280, height: 810 },
      });
      p.setDefaultTimeout(12000);
      if (mobile) await p.addInitScript(() => (window.androidBridge = {}));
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
      await p.fill("[name=user]", "superadmin");
      await p.fill("[name=password]", roles.superadmin);
      await p.click(".access .primary");
      for (const id of ["fields", "entries", "maintenance"])
        await p
          .locator('[data-tool="' + id + '"]')
          .first()
          .waitFor();
      await p.click('[data-tool="maintenance"]');
      await p
        .locator(".bookMaintenance span")
        .first()
        .waitFor();
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      console.log(mobile ? "Android layout passed" : "Desktop passed");
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 350));
  process.exitCode = 1;
});
