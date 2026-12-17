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
    await p.getByText("PK-000001", { exact: true }).click();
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
    await p.fill("#cashCheck", "111");
    assert(await p.isDisabled("#approve"));
    await p.fill("#cashCheck", "110");
    await p.fill("#bankCheck", "0");
    await p.click("#approve");
    assert.match(await p.innerText("#summary"), /Closing ₹110.00/);
    await p.setInputFiles("#csv", file);
    await p.waitForSelector("#approve:disabled");
    assert.match(await p.innerText("#batch"), /Duplicate/);
    await p.click("#cancel");
    const chooser = p.waitForEvent("filechooser");
    await p.getByText("Attach bill", { exact: true }).last().click();
    await (await chooser).setFiles("public/192.png");
    await p.getByText("Bill", { exact: true }).waitFor();
    p.once("dialog", (dialog) => dialog.accept("Test correction"));
    await p.getByText("Reverse", { exact: true }).first().click();
    assert.match(await p.innerText("#summary"), /Closing ₹84.50/);
    const saved = p.waitForEvent("download");
    await p.click("#save");
    const updated = await (await saved).path();
    await p.reload();
    await open(updated);
    await p.fill("#period", "2025-04");
    await p.getByText("Activity history", { exact: false }).click();
    assert.match(await p.innerText("#historyLog"), /Test correction/);
    await p.getByText("PK-000001", { exact: true }).click();
    assert.match(await p.innerText("#slip"), /VOID/);
    await p.keyboard.press("Escape");
    const bill = p.waitForEvent("download");
    await p.getByText("Bill", { exact: true }).click();
    assert(
      fs
        .readFileSync(await (await bill).path())
        .equals(fs.readFileSync("public/192.png")),
    );
    const excel = p.waitForEvent("download");
    await p.click("#excel");
    const path = require("path"),
      tmp = require("os").tmpdir();
    await (await excel).saveAs(path.join(tmp, "sample-report.xlsx"));
    await p.emulateMedia({ media: "print" });
    await p.pdf({ path: path.join(tmp, "sample-report.pdf") });
    console.log("Ledger, migration and report checks passed");
  } finally {
    await b.close();
  }
})();
