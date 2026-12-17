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
    const fs = require("node:fs"),
      crypto = require("node:crypto");
    const salt = crypto.randomBytes(16),
      iv = crypto.randomBytes(12),
      pass = "test-passphrase";
    const key = crypto.pbkdf2Sync(pass, salt, 600000, 32, "sha256");
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const plain = JSON.stringify([
      ["2025-03-15", "Cash", "Opening", "Legacy", "Income", "100.00"],
    ]);
    const data = Buffer.concat([
      cipher.update(plain),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    await p.goto("http://127.0.0.1:4174");
    await p.click("summary");
    await p.setInputFiles("#archive", {
      name: "test.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(
        require("fflate").zipSync({
          "photo.png": fs.readFileSync("public/512.png"),
          "ignored.txt": new Uint8Array(),
        }),
      ),
    });
    await p.locator("#choices button").first().click();
    assert.match(await p.innerText("#media"), /headers \(1\)/);
    await p.click("summary");
    async function open(file) {
      await p.setInputFiles("#backup", file);
      await p.fill("#password", pass);
      await p.click("#login button");
      await p.waitForSelector("#book:visible");
    }
    await open({
      name: "legacy.vault",
      mimeType: "application/octet-stream",
      buffer: Buffer.from(
        JSON.stringify({ salt: [...salt], iv: [...iv], data: [...data] }),
      ),
    });
    assert.match(await p.innerText("#total"), /100.00/);
    await p.click("#directory summary");
    await p.fill("#personName", "மீனா");
    await p.click("#person button");
    await p.click("#people button:last-child");
    await p.fill("#entry [name=date]", "2025-04-12");
    await p.fill("#entry [name=description]", "Page 1");
    await p.fill("#entry [name=amount]", "25.50");
    await p.click("#entry button");
    await p.click("#people button");
    await p.fill("#personName", "New name");
    await p.click("#person button");
    const pending = p.waitForEvent("download");
    await p.click("#save");
    const vault = await (await pending).path();
    assert(!fs.readFileSync(vault, "utf8").includes("New name"));
    await p.reload();
    await open(vault);
    await p.click("#rows button");
    assert.match(await p.innerText("#slip"), /PK-000001[\s\S]*மீனா/);
    await p.emulateMedia({ media: "print" });
    assert(!(await p.isVisible("#book")));
    await p.emulateMedia({ media: "screen" });
    await p.keyboard.press("Escape");
    await p.fill("#period", "2025-04");
    assert.match(
      await p.innerText("#summary"),
      /Opening ₹100.00.*Closing ₹125.50/,
    );
    const file = {
      name: "test.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "date,account,category,description,type,amount\n2025-04-15,Cash,Flowers,Page 2,Expense,15.50",
      ),
    };
    await p.setInputFiles("#csv", file);
    await p.click("#approve");
    assert.match(await p.innerText("#summary"), /Closing ₹110.00/);
    await p.setInputFiles("#csv", file);
    await p.waitForSelector("#approve:disabled");
    assert.match(await p.innerText("#batch"), /Duplicate/);
    console.log("Phase 3 passed");
  } finally {
    await b.close();
  }
})();
