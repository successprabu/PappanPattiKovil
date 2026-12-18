// Uses Chromium's synthetic microphone. No real audio or online recognition.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 840 },
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(13000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", async (d) => {
      errors.push(d.message());
      await d.accept();
    });
    await p.addInitScript(() => {
      window.SpeechRecognition = class {
        start() {
          this.onresult({
            results: [
              [
                {
                  transcript:
                    this.lang === "ta-IN"
                      ? "செலவு ௫௦௦ ரூபாய் ரொக்கம் பூக்கள்"
                      : "Income 2,500.50 rupees bank donation",
                },
              ],
            ],
          });
          this.onend();
        }
        abort() {}
      };
    });
    async function open(file, pass = "synthetic-book-only") {
      await p.goto("http://127.0.0.1:4173/login/", {
        waitUntil: "networkidle",
      });
      await p.fill("[name=user]", "treasurer");
      await p.fill(
        "[name=password]",
        JSON.parse(fs.readFileSync(process.env.ROLE_FILE)).treasurer,
      );
      await p.click(".access .primary");
      await p.click('[data-tool="help"]');
      const help = await p.locator(".changes").textContent();
      assert(
        !help.includes("புதிய அடிக்குறிப்பு") && !help.includes("Updated footer"),
      );
      assert(help.includes("குரல் மூலம் வரவு செலவு"));
      await p.click('[data-tool="entry"]');
      const frame = p.frameLocator('iframe[title="Ledger"]');
      await frame.locator("#entry").waitFor();
      assert(await frame.locator("#book").isHidden());
      if (!file) {
        await frame.locator("#entry [name=category] + button.fieldMic").click();
        assert.match(
          await frame.locator("#entry [name=category]").inputValue(),
          /பூக்கள்/,
        );
        await frame.locator("#entry [name=category]").fill("");
      }
      if (file) await frame.locator("#backup").setInputFiles(file);
      await frame.locator("#password").fill(pass);
      await frame.locator("#login button:not([type=button])").click();
      await frame.locator("#book").waitFor();
      return frame;
    }
    let frame = await open();
    const input = (s) => frame.locator(s),
      value = (name) => input('#entry [name="' + name + '"]').inputValue();
    await input("#dictate").click();
    assert.equal(await value("amount"), "500");
    assert.equal(await value("category"), "பூக்கள்");
    assert.equal(await value("type"), "Expense");
    assert.equal(await input("#rows tr").count(), 0);
    if (process.env.SHOTS) {
      await p.setViewportSize({ width: 1440, height: 1400 });
      await input("#entry").screenshot({
        path: process.env.SHOTS + "entry.png",
      });
      await p.setViewportSize({ width: 390, height: 840 });
    }
    await input("#recordNote").click();
    await input("#recordNote[aria-pressed=true]").waitFor();
    assert(await input("#postEntry").isDisabled());
    await p.waitForTimeout(750);
    await input("#recordNote").click();
    await input("#voicePreview").waitFor();
    await input("#postEntry").click();
    await input("#rows .voicePlayer").waitFor();
    await input("#speechLang").selectOption("en-IN");
    await input("#dictate").click();
    assert.equal(await value("type"), "Income");
    assert.equal(await value("amount"), "2500.50");
    assert.equal(await value("account"), "Bank");
    await input("#postEntry").click();
    assert.equal(await input("#rows tr").count(), 2);
    const download = p.waitForEvent("download");
    await input("#save").click();
    const file = await (await download).path();
    assert(!fs.readFileSync(file, "utf8").includes("audio/"));
    frame = await open(file);
    assert.equal(await input("#rows tr").count(), 2);
    assert.equal(await input("#rows .voicePlayer").count(), 1);
    const row = input("#rows tr").filter({ hasText: "பூக்கள்" });
    await row.locator("audio").evaluate((audio) => audio.play());
    assert.equal(
      await row.locator("audio").evaluate((audio) => audio.error),
      null,
    );
    await input("#rekey").evaluate((f) => (f.closest("details").open = true));
    const replacement = "synthetic-replacement";
    await input("#newBookPass").fill(replacement);
    await input("#repeatBookPass").fill(replacement);
    const renewed = p.waitForEvent("download");
    await input("#rekey button:not([type=button])").click();
    frame = await open(await (await renewed).path(), replacement);
    assert.equal(await input("#rows tr").count(), 2);
    assert.equal(await input("#rows .voicePlayer").count(), 1);
    assert.deepEqual(errors, []);
    console.log(
      "Tamil and English drafts, manual posting, audio capture and encrypted playback passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 500));
  process.exitCode = 1;
});
