const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1000, height: 850 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => {
      if (d.type() === "alert") errors.push(d.message());
      d.accept();
    });
    p.setDefaultTimeout(8000);
    await p.goto("http://127.0.0.1:4174");
    async function open() {
      await p.fill("#password", "synthetic-ledger-pass");
      await p.click("#login button");
      await p.waitForSelector("#book:visible");
    }
    await open();
    const field = (k) => p.locator("#entry [name=" + k + "]");
    for (const [type, category, amount, description] of [
      ["Income", "Donation", "2000", "Festival collection"],
      ["Expense", "Flowers", "500", "Morning pooja"],
    ]) {
      await field("type").selectOption(type);
      await field("category").fill(category);
      await field("amount").fill(amount);
      await field("description").fill(description);
      await p.click("#postEntry");
    }
    assert.equal(await p.locator(".entryCard").count(), 2);
    await p.locator(".entryCard button").first().click();
    await field("amount").fill("450");
    await p.click("#postEntry");
    assert.match(await p.innerText("#total"), /1,550/);
    await p.fill("#searchEntry", "Flowers");
    assert.equal(await p.locator(".entryCard").count(), 1);
    await p.locator(".entryCard button").last().click();
    assert.match(await p.innerText("#total"), /2,000/);
    await p.waitForFunction(
      () =>
        document
          .querySelector("#storageState")
          .textContent.startsWith("Saved") &&
        JSON.parse(
          localStorage.getItem(
            Object.keys(localStorage).find((k) => k.startsWith("kovil.book.")),
          ),
        ).data,
    );
    await p.evaluate(() => queue);
    await p.reload();
    await open();
    assert.equal(await p.locator(".entryCard").count(), 1);
    await p.selectOption("#entryFilter", "Deleted");
    await p.click(".entryCard button");
    await p.selectOption("#entryFilter", "");
    assert.equal(await p.locator(".entryCard").count(), 2);
    assert.match(await p.innerText("#total"), /1,550/);
    await p.evaluate(() => queue);
    if (process.env.SHOTS)
      await p
        .locator("#entries")
        .screenshot({ path: process.env.SHOTS + "entries.png" });
    assert.deepEqual(errors, []);
    console.log(
      "Add, list, edit, search, delete, encrypted reopen, restore and totals passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 500));
  process.exitCode = 1;
});
