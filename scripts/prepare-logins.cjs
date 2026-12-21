// Run from the checkout. Input is a private JSON file outside the repository.
const fs = require("node:fs"),
  crypto = require("node:crypto"),
  path = require("node:path");
const { admin, temporaryAdmin, temporarySuperadmin } = JSON.parse(
  fs.readFileSync(process.argv[2], "utf8").replace(/^\uFEFF/, ""),
);
const output = path.resolve(process.argv[3]);
if (output.startsWith(process.cwd() + path.sep) || output === process.cwd())
  throw Error("Choose a new private directory outside the repository");
if (
  new Set([admin, temporaryAdmin, temporarySuperadmin]).size !== 3 ||
  [temporaryAdmin, temporarySuperadmin].some(
    (p) => typeof p !== "string" || p.trim().length < 20,
  )
)
  throw Error("Use two unique temporary passwords of 20+ characters");
const key = (p, s) => crypto.pbkdf2Sync(p, s, 600000, 32, "sha256");
function wrap(value, password) {
  const salt = crypto.randomBytes(16),
    iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(password, salt), iv);
  return Buffer.concat([
    salt,
    iv,
    cipher.update(value),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
}
const old = fs.readFileSync("public/roles/admin.bin");
const decipher = crypto.createDecipheriv(
  "aes-256-gcm",
  key(admin, old.subarray(0, 16)),
  old.subarray(16, 28),
);
decipher.setAuthTag(old.subarray(-16));
const tools = JSON.parse(
  Buffer.concat([decipher.update(old.subarray(28, -16)), decipher.final()]),
);
if (tools.user !== "admin" || !tools.editor || !tools.accounts)
  throw Error("Unexpected admin bundle");
tools.user = "superadmin";
const superKey = crypto.randomBytes(32).toString("hex");
fs.mkdirSync(output, { mode: 0o700 });
function write(name, data) {
  fs.writeFileSync(path.join(output, name), data, { flag: "wx", mode: 0o600 });
}
write("kovil-superadmin.bin", wrap(JSON.stringify(tools), superKey));
for (const [user, original, password] of [
  ["admin", admin, temporaryAdmin],
  ["superadmin", superKey, temporarySuperadmin],
]) {
  write(
    user + ".json",
    JSON.stringify({ login: wrap(original, password).toString("base64") }),
  );
}
