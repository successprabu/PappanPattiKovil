// Run publish.cjs against release A (4193). Start a fresh release B on 4188
// with no published folder and the same persistent storage.
const assert = require("node:assert/strict"),
  { createHash } = require("node:crypto");
const a = "http://127.0.0.1:4193",
  b = "http://127.0.0.1:4188";
(async () => {
  const state = await (await fetch(a + "/publish.php")).json();
  assert(state.persistent);
  const files = [
    ...state.content.headers,
    ...state.content.gallery,
    ...Object.values(state.content.pageImages).flat(),
  ];
  assert(files.length >= 3);
  for (const file of files) {
    const response = await fetch(
      b + "/publish.php?photo=" + file.split("/").pop(),
    );
    assert.equal(response.status, 200);
    const digest = createHash("sha256")
      .update(Buffer.from(await response.arrayBuffer()))
      .digest("hex");
    assert(file.includes(digest));
  }
  const fresh = await (await fetch(b + "/publish.php")).json();
  assert.deepEqual(fresh, state);
  for (const path of files) assert.equal((await fetch(b + path)).status, 200);
  console.log(
    "New release preserved gallery, header, page photos, titles, revision and legacy links",
  );
})();
