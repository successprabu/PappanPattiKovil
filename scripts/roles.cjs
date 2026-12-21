// Run offline with a private JSON file outside the repository. Only encrypted tool bundles are published.
const fs = require("node:fs"),
  crypto = require("node:crypto");
const read = (name) => fs.readFileSync("private/" + name, "utf8");
const html = read("index.html"),
  js = read("admin.js"),
  dash = read("dashboard.js");
function part(text, from, to) {
  const start = text.indexOf(from),
    end = text.indexOf(to, start + 1);
  if (start < 0 || end < 0) throw Error("Missing module boundary " + from);
  return text.slice(start, end);
}
const head =
  html.slice(0, html.indexOf('<link rel="stylesheet"')) +
  "<style>" +
  read("dashboard.css") +
  "</style>";
const common = part(js, "const el =", "const keys =");
function script(source) {
  return (
    "<script>" + source.replace(/<\/script/gi, "<\\/script") + "\n</script>"
  );
}
const editor =
  head +
  part(html, "<details>", "<h2>Private ledger").replace(
    "<details>",
    "<details open>",
  ) +
  script(read("fflate.min.js")) +
  script(
    common +
      part(js, "const keys =", "const columns =") +
      part(dash, "function node(", "function listPeople(") +
      read("photos.js"),
  );
const accounts =
  head +
  part(html, "<h2>Private ledger", '<script src="papaparse') +
  part(html, "<dialog", '<script src="fflate') +
  script(read("papaparse.min.js")) +
  script(read("fflate.min.js")) +
  script(
    common +
      js
        .slice(js.indexOf("const columns ="))
        .replace(
          "() => location.reload()",
          '() => window.parent.postMessage("lock-book","*")',
        ) +
      "\n" +
      dash +
      "\n" +
      read("reports.js") +
      "\n" +
      read("voice.js") +
      "\n" +
      read("entries.js") +
      "\nwindow.hasChanges=()=>dirty||!!pendingVoice;",
  );
// Only the non-publishing editor and empty ledger UI are shared with staff.
if (process.argv[2] === "--staff-tools") {
  const packed = require("node:zlib")
    .gzipSync(
      JSON.stringify({
        editor,
        accounts: accounts.replace(
          "<h2>Private ledger",
          "<style>body:not(.simpleLedger)>h2,body:not(.simpleLedger)>#entry,body:not(.simpleLedger)>#login{display:none}</style><h2>Private ledger",
        ),
      }),
    )
    .toString("base64");
  fs.writeFileSync(
    "public/staff-tools.php",
    "<?php\nreturn json_decode(gzdecode(base64_decode('" +
      packed +
      "')),true,8,JSON_THROW_ON_ERROR);\n",
  );
  process.exit(0);
}
// Account-only updates retain the deployed editor and publishing identity.
const accountsOnly = process.argv.includes("--accounts-only");
// Each release of the role files rotates the signing pair. Deploy admin.pem and admin.bin together.
const pair = crypto.generateKeyPairSync("rsa", { modulusLength: 3072 });
const pem = pair.publicKey.export({ type: "spki", format: "pem" });
const publisher = script(
  "const signingKey=" +
    JSON.stringify(pair.privateKey.export({ format: "jwk" })) +
    ";",
);
const adminEditor =
  editor.replace("<script>", () => publisher + "<script>") +
  script(read("publish.js"));
function encrypt(password, data) {
  const salt = crypto.randomBytes(16),
    iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(password, salt, 600000, 32, "sha256");
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const body = cipher.update(data);
  return Buffer.concat([salt, iv, body, cipher.final(), cipher.getAuthTag()]);
}

// Build a new signing identity offline. Only the hosting owner can deploy it.
const oneFile = process.argv[2] === "--owner";
if (oneFile || process.argv[2] === "--new-admins") {
  const path = require("node:path");
  const output = path.resolve(process.argv[3]);
  const parent = fs.realpathSync(path.dirname(output));
  const rel = path.relative(fs.realpathSync("."), parent);
  if (!path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep))
    throw Error("Choose a new folder outside the repository");
  const files = {};
  if (!oneFile) fs.mkdirSync(output, { mode: 0o700 });
  function write(name, data) {
    if (oneFile) {
      files[name === "kovil-superadmin.bin" ? "superadmin.bin" : name] =
        Buffer.from(data).toString("base64");
      return;
    }
    fs.writeFileSync(path.join(output, name), data, {
      mode: 0o600,
      flag: "wx",
    });
  }
  write("admin.pem", pem);
  const credentials = [];
  for (const user of ["admin", "superadmin"]) {
    const secret = crypto.randomBytes(32).toString("hex");
    const temporary = crypto.randomBytes(24).toString("base64url");
    write(
      user === "admin" ? "admin.bin" : "kovil-superadmin.bin",
      encrypt(secret, JSON.stringify({ user, editor: adminEditor, accounts })),
    );
    write(
      user + ".json",
      JSON.stringify({ login: encrypt(temporary, secret).toString("base64") }),
    );
    credentials.push(user + "  " + temporary);
  }
  if (oneFile) {
    const json = JSON.stringify(files);
    const digest = crypto.createHash("sha256").update(json).digest("hex");
    fs.writeFileSync(output, digest + "\n" + json, { mode: 0o600, flag: "wx" });
  }
  console.log(
    "Temporary passwords. Store privately and change after deployment.",
  );
  console.log(credentials.join("\n"));
  process.exitCode = 0;
} else {
  const passwords = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  for (const [user, tools] of Object.entries({
    admin: { editor: adminEditor, accounts },
    editor: { editor },
    treasurer: { accounts },
  })) {
    const password = passwords[user];
    if (typeof password !== "string" || password.length < 16)
      throw Error("Use a strong password for " + user);
    if (accountsOnly) {
      if (user === "editor") continue;
      const old = fs.readFileSync("public/roles/" + user + ".bin");
      const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        crypto.pbkdf2Sync(password, old.subarray(0, 16), 600000, 32, "sha256"),
        old.subarray(16, 28),
      );
      decipher.setAuthTag(old.subarray(-16));
      const existing = JSON.parse(
        Buffer.concat([
          decipher.update(old.subarray(28, -16)),
          decipher.final(),
        ]),
      );
      if (existing.user !== user || !existing.accounts)
        throw Error("Unexpected role");
      if (user === "admin") {
        if (!existing.editor) throw Error("Missing editor");
        tools.editor = existing.editor;
      }
    }
    fs.writeFileSync(
      "public/roles/" + user + ".bin",
      encrypt(password, JSON.stringify({ user, ...tools })),
    );
  }

  if (!accountsOnly) fs.writeFileSync("public/roles/admin.pem", pem);
}
