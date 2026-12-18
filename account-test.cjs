const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
(async () => {
  const initial = JSON.parse(fs.readFileSync(process.env.ROLE_FILE)).treasurer;
  async function request(password, op = "login", next = "") {
    const response = await fetch("http://127.0.0.1:4193/account.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user: "treasurer", password, op, next }),
    });
    const data = await response.json();
    return { status: response.status, json: () => data };
  }
  assert.equal((await request("invalid", "enroll")).status, 403);
  const { token } = (await request(initial, "enroll")).json();
  assert(token);
  assert.equal((await request(token, "device")).json().user, "treasurer");
  assert.equal(
    (await request(crypto.randomBytes(32).toString("hex"), "device")).status,
    403,
  );
  const changed = crypto.randomUUID();
  assert.equal((await request(initial)).status, 200);
  const { code } = await (await request(initial, "change", changed)).json();
  assert(code);
  assert.equal((await request(token, "device")).status, 403);
  assert.equal((await request(initial)).status, 403);
  assert.equal((await request(changed)).status, 200);
  assert.equal((await request("fake", "reset", initial)).status, 403);
  assert.equal((await request(code, "reset", initial)).status, 200);
  assert.equal((await request(code, "reset", changed)).status, 403);
  assert.equal((await request(initial)).status, 200);
  console.log("Change, reset, old password and recovery replay checks passed");
})();
