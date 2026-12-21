// Run locally from the project root. Never upload the password file.
const fs = require("node:fs"),
  crypto = require("node:crypto");
const { admin, superadmin } = JSON.parse(
  fs.readFileSync(process.argv[2], "utf8"),
);
if (
  typeof superadmin !== "string" ||
  superadmin.trim().length < 20 ||
  superadmin === admin
)
  throw Error(
    "Choose a separate Super Admin password of at least 20 characters",
  );
const key = (password, salt) =>
  crypto.pbkdf2Sync(password, salt, 600000, 32, "sha256");
const old = fs.readFileSync("public/roles/admin.bin");
const d = crypto.createDecipheriv(
  "aes-256-gcm",
  key(admin, old.subarray(0, 16)),
  old.subarray(16, 28),
);
d.setAuthTag(old.subarray(-16));
const tools = JSON.parse(
  Buffer.concat([d.update(old.subarray(28, -16)), d.final()]),
);
if (tools.user !== "admin" || !tools.editor || !tools.accounts)
  throw Error("Missing administrator tools");
tools.user = "superadmin";
const salt = crypto.randomBytes(16),
  iv = crypto.randomBytes(12);
const c = crypto.createCipheriv("aes-256-gcm", key(superadmin, salt), iv);
fs.writeFileSync(
  process.argv[3],
  Buffer.concat([
    salt,
    iv,
    c.update(JSON.stringify(tools)),
    c.final(),
    c.getAuthTag(),
  ]),
  { mode: 0o600, flag: "wx" },
);
